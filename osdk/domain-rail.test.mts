import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, it } from "node:test";
import {
  isValidIban, parseIban, assertBalancedPosting, isBalanced, computeAccountBalanceMinor,
  assertSettleableBatch, isValidTransactionStatus, canTransitionTransactionStatus,
  buildXs2aPaymentInitiationRequest, parseXs2aPaymentInitiationRequest,
  buildXs2aPaymentResponse, parseXs2aPaymentResponse, centsToAmountValue, amountValueToCents,
  assertLedgerEntryAmount, DomainValidationError,
} from "./domain.mts";
import { openBankingSqliteStore } from "./sqlite-store.mts";
import { getAccountBalance, listLedgerPostings, verifyBatchConservation, verifyAuditChain } from "./queries.mts";
import { LoopbackSandboxXs2aAdapter, LiveAspspXs2aAdapter, RailGateError, newRequestId } from "./rail-adapter.mts";

const IBAN_DE = "DE89370400440532013000";
const IBAN_GB = "GB29NWBK60161331926819";
const balanced = [
  { accountId: "acct-a", side: "debit" as const, amountMinorUnits: 10000, currency: "EUR" },
  { accountId: "acct-b", side: "credit" as const, amountMinorUnits: 10000, currency: "EUR" },
];

describe("AWAI-4630 banking IBAN + ledger", () => {
  it("IBAN parser + mod-97", () => {
    assert.equal(isValidIban(IBAN_DE), true);
    assert.equal(parseIban(IBAN_DE)?.country, "DE");
    assert.equal(parseIban(IBAN_DE)?.checkDigits, "89");
    assert.equal(isValidIban("DE89370400440532013001"), false);
  });
  it("double-entry conservation, reject floats/NaN/negative/unbalanced", () => {
    assert.equal(isBalanced(balanced), true);
    assert.deepEqual(assertBalancedPosting(balanced)[0], { currency: "EUR", debitTotal: 10000, creditTotal: 10000, balanced: true });
    assert.throws(() => assertBalancedPosting([{ accountId: "a", side: "debit", amountMinorUnits: 100, currency: "EUR" }]), /Unbalanced/);
    assert.throws(() => assertLedgerEntryAmount(12.5), DomainValidationError);
    assert.throws(() => assertLedgerEntryAmount(Number.NaN), DomainValidationError);
    assert.throws(() => assertLedgerEntryAmount(-5), DomainValidationError);
    assert.throws(() => assertLedgerEntryAmount("100" as never), DomainValidationError);
  });
  it("balance derived from posted entries only", () => {
    const postings = [
      { entityId: "p1", accountId: "acct-a", postingDirection: "credit", amountMinorUnits: 5000, currencyCode: "EUR" },
      { entityId: "p2", accountId: "acct-a", postingDirection: "debit", amountMinorUnits: 2000, currencyCode: "EUR" },
      { entityId: "p3", accountId: "acct-b", postingDirection: "credit", amountMinorUnits: 9999, currencyCode: "EUR" },
    ];
    assert.equal(computeAccountBalanceMinor(postings, "acct-a"), 3000);
  });
  it("clearing batch: zero-sum before settle, reject double settlement", () => {
    const ok = assertSettleableBatch({ batchId: "b1", settlementCurrency: "EUR", entriesByBatch: balanced, participantIds: ["p1", "p2"], currentStatus: "pending" });
    assert.equal(ok[0].balanced, true);
    assert.throws(() => assertSettleableBatch({ batchId: "b1", settlementCurrency: "EUR", entriesByBatch: balanced, participantIds: ["p1"], currentStatus: "settled" }), /already settled/);
    assert.throws(() => assertSettleableBatch({ batchId: "b1", settlementCurrency: "EUR", entriesByBatch: [{ accountId: "a", side: "debit", amountMinorUnits: 1, currency: "EUR" }], participantIds: ["p1"], currentStatus: "pending" }), DomainValidationError);
  });
});

describe("AWAI-4630 banking XS2A v1.3.11", () => {
  const input = { paymentProduct: "sepa-credit-transfers", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, creditorName: "Creditor Ltd", amountMinorUnits: 12345, currency: "EUR", endToEndIdentification: "E2E-1" };
  it("request/response builders + status validation", () => {
    const body = buildXs2aPaymentInitiationRequest(input);
    assert.equal((body.instructedAmount as { amount: string }).amount, "123.45");
    const parsed = parseXs2aPaymentInitiationRequest(body);
    assert.equal(parsed.amountMinorUnits, 12345);
    assert.equal(parsed.debtorIban, IBAN_DE);
    assert.throws(() => buildXs2aPaymentInitiationRequest({ ...input, debtorAccountId: "DE00370400440532013000" }), DomainValidationError);
    assert.throws(() => buildXs2aPaymentInitiationRequest({ ...input, paymentProduct: "nope" }), DomainValidationError);
    assert.throws(() => buildXs2aPaymentInitiationRequest({ ...input, amountMinorUnits: 12.5 }), DomainValidationError);
    assert.equal(isValidTransactionStatus("RCVD"), true);
    assert.equal(isValidTransactionStatus("BOGUS"), false);
    assert.equal(canTransitionTransactionStatus("RCVD", "ACSP"), true);
    assert.equal(canTransitionTransactionStatus("RJCT", "ACSP"), false);
    assert.equal(canTransitionTransactionStatus("ACSC", "RCVD"), false);
    const resp = buildXs2aPaymentResponse("pay-1", "ACSP", { self: "/v1/payments/pay-1" });
    assert.equal(parseXs2aPaymentResponse(resp).valid, true);
    assert.equal(parseXs2aPaymentResponse({ transactionStatus: "BOGUS", paymentId: "x" }).valid, false);
    assert.equal(centsToAmountValue(12345), "123.45");
    assert.equal(amountValueToCents("123.45"), 12345);
  });
});

describe("AWAI-4630 banking SQLite persistence + tamper", () => {
  it("reload + audit chain tamper detection + queries", () => {
    const dir = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "bank-db-"));
    const dbPath = join(dir, "banking.sqlite");
    try {
      const s1 = openBankingSqliteStore(dbPath);
      s1.putObject("BankingAccount", IBAN_DE, { entityId: IBAN_DE, iban: IBAN_DE, currencyCode: "EUR" });
      s1.putObject("LedgerPosting", "post-1", { entityId: "post-1", accountId: IBAN_DE, postingDirection: "credit", amountMinorUnits: 5000, currencyCode: "EUR", clearingBatchId: "batch-1" });
      s1.putObject("LedgerPosting", "post-2", { entityId: "post-2", accountId: IBAN_GB, postingDirection: "debit", amountMinorUnits: 5000, currencyCode: "EUR", clearingBatchId: "batch-1" });
      s1.putObject("ClearingBatch", "batch-1", { entityId: "batch-1", batchStatus: "pending", settlementCurrency: "EUR" });
      assert.equal(verifyAuditChain(s1).ok, true);
      s1.close();
      const s2 = openBankingSqliteStore(dbPath);
      assert.equal(getAccountBalance(s2, IBAN_DE).balanceMinorUnits, 5000);
      assert.equal(listLedgerPostings(s2).length, 2);
      const cons = verifyBatchConservation(s2, "batch-1");
      assert.equal(cons.conservation[0].balanced, true);
      assert.equal(verifyAuditChain(s2).ok, true);
      s2.rawDb().prepare("UPDATE audit_ledger SET payload_json = ? WHERE seq = 1").run(JSON.stringify({ tampered: 1 }));
      assert.equal(verifyAuditChain(s2).ok, false);
      s2.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe("AWAI-4630 banking XS2A rails", () => {
  it("sandbox roundtrip + live fail-closed", async () => {
    const store = openBankingSqliteStore(":memory:");
    const rail = new LoopbackSandboxXs2aAdapter({ store });
    const input = { paymentProduct: "sepa-credit-transfers", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, creditorName: "Creditor Ltd", amountMinorUnits: 5000, currency: "EUR" };
    const res = await rail.initiatePayment(input, { requestId: newRequestId() });
    assert.equal(res.transactionStatus, "ACSP");
    assert.match(res.auditDigest, /^[0-9a-f]{64}$/);
    const status = await rail.getPaymentStatus(res.paymentId);
    assert.equal(status?.transactionStatus, "ACSP");
    const ais = await rail.requestAccountInformation(IBAN_DE, { requestId: newRequestId() });
    assert.equal(ais.iban, IBAN_DE);
    assert.equal(ais.balances[0].balanceType, "interimBooked");
    await assert.rejects(() => rail.initiatePayment(input, { requestId: "not-a-uuid" }), /X-Request-ID/);
    assert.equal(verifyAuditChain(store).ok, true);
    store.close();
    const live = new LiveAspspXs2aAdapter();
    await assert.rejects(() => live.initiatePayment(input, { requestId: newRequestId() }), (e: unknown) => e instanceof RailGateError && e.requiresOwner === true && e.gate === "ADR-0042-O1-O2-O5");
    await assert.rejects(() => live.requestAccountInformation(IBAN_DE, { requestId: newRequestId() }), RailGateError);
  });
});

import { createDomainOsdkRuntime, computeValidationDigest } from "./runtime.mts";

describe("AWAI-4630 review: runtime domain wiring + durable read source", () => {
  function payload(extra: Record<string, unknown>): Record<string, unknown> {
    const base: Record<string, unknown> = { entityId: `rt-${Math.random().toString(36).slice(2, 10)}`, egressPermitted: false, executionMode: "VALIDATE_ONLY", governanceStatus: "admitted", createdAt: "2026-12-21T00:00:00.000Z", ...extra };
    base.validationDigest = computeValidationDigest(base);
    return base;
  }
  it("VALIDATE_ONLY computes digest without pre-supply; EXECUTE requires it", () => {
    const rt = createDomainOsdkRuntime();
    const noDigest: Record<string, unknown> = { entityId: "discovery-1", iban: IBAN_DE, currencyCode: "EUR", balanceMinorUnits: 0, egressPermitted: false, executionMode: "VALIDATE_ONLY", governanceStatus: "admitted", createdAt: "2026-12-21T00:00:00.000Z" };
    const dry = rt.executeAction("open-banking-account", "VALIDATE_ONLY", noDigest);
    assert.equal(dry.ok, true);
    assert.match(dry.receipt!.validationDigest, /^[0-9a-f]{64}$/);
    assert.equal(rt.executeAction("open-banking-account", "VALIDATE_AND_EXECUTE", { ...noDigest, entityId: "discovery-2" }).ok, false);
  });
  it("rejects invalid IBAN/currency/float/unbalanced/bad status fail-closed", () => {
    const rt = createDomainOsdkRuntime();
    assert.equal(rt.executeAction("open-banking-account", "VALIDATE_ONLY", payload({ iban: "DE00370400440532013000", currencyCode: "EUR", balanceMinorUnits: 0 })).ok, false);
    assert.equal(rt.executeAction("open-banking-account", "VALIDATE_ONLY", payload({ iban: IBAN_DE, currencyCode: "eur", balanceMinorUnits: 0 })).ok, false);
    assert.equal(rt.executeAction("record-balanced-posting", "VALIDATE_ONLY", payload({ postingDirection: "debit", amountMinorUnits: 12.5, currencyCode: "EUR" })).ok, false);
    assert.equal(rt.executeAction("record-balanced-posting", "VALIDATE_ONLY", payload({ entries: [{ accountId: "a", side: "debit", amountMinorUnits: 100, currency: "EUR" }, { accountId: "b", side: "credit", amountMinorUnits: 50, currency: "EUR" }] })).ok, false);
    assert.equal(rt.executeAction("record-balanced-posting", "VALIDATE_ONLY", payload({ entries: [{ accountId: "a", side: "debit", amountMinorUnits: 100, currency: "EUR" }, { accountId: "b", side: "credit", amountMinorUnits: 100, currency: "EUR" }] })).ok, true);
    assert.equal(rt.executeAction("initiate-open-banking-payment", "VALIDATE_ONLY", payload({ payerIban: IBAN_DE, payeeIban: IBAN_GB, amountMinorUnits: 100, currencyCode: "EUR", transactionStatus: "BOGUS" })).ok, false);
    assert.equal(rt.executeAction("initiate-open-banking-payment", "VALIDATE_ONLY", payload({ payerIban: IBAN_DE, payeeIban: IBAN_GB, amountMinorUnits: 100, currencyCode: "EUR", transactionStatus: "ACSP" })).ok, true);
    assert.equal(rt.executeAction("register-clearing-participant", "VALIDATE_ONLY", payload({ participantName: "X", participantStatus: "active", bicCode: "BAD" })).ok, false);
  });
  it("settle: double-settlement rejected", () => {
    const rt = createDomainOsdkRuntime();
    const create = payload({ entityId: "batch-rt-1", batchStatus: "settled", totalAmountMinorUnits: 0, settlementCurrency: "EUR" });
    assert.equal(rt.executeAction("settle-clearing-batch", "VALIDATE_AND_EXECUTE", create).ok, true);
    const again = payload({ entityId: "batch-rt-1", batchStatus: "settled", totalAmountMinorUnits: 0, settlementCurrency: "EUR" });
    assert.equal(rt.executeAction("settle-clearing-batch", "VALIDATE_ONLY", again).ok, false);
  });
  it("reopen -> listObjects returns persisted records; duplicate PK rejected", () => {
    const dir = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "bank-rt-"));
    const dbPath = join(dir, "rt.sqlite");
    try {
      const rt1 = createDomainOsdkRuntime({ dbPath });
      const p1 = payload({ entityId: IBAN_DE, iban: IBAN_DE, currencyCode: "EUR", balanceMinorUnits: 0 });
      assert.equal(rt1.executeAction("open-banking-account", "VALIDATE_AND_EXECUTE", p1).ok, true);
      rt1.closeDurableStore();
      const rt2 = createDomainOsdkRuntime({ dbPath });
      assert.equal(rt2.listObjects("BankingAccount").length, 1);
      assert.equal(rt2.listObjects("BankingAccount")[0].iban, IBAN_DE);
      assert.equal(rt2.executeAction("open-banking-account", "VALIDATE_AND_EXECUTE", p1).ok, false);
      rt2.closeDurableStore();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
