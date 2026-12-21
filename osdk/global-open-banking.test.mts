import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, it } from "node:test";
import { DomainValidationError } from "./domain.mts";
import { openBankingSqliteStore } from "./sqlite-store.mts";
import {
  REGIONAL_PROFILES,
  LiveRegionalAspspGateError,
  LiveRegionalAspspAdapter,
  startLoopbackMultiRegionAspspServer,
  normalizeToCanonicalPayment,
  normalizeToCanonicalConsent,
  normalizeToCanonicalAccountInformation,
  assertNoRawCredentials,
  getRegionalProfile,
  newGlobalRequestId,
} from "./global-open-banking.mts";

const IBAN_DE = "DE89370400440532013000";
const IBAN_GB = "GB29NWBK60161331926819";

function regionalBodies(): Array<{ profileId: string; currency: string; payment: Record<string, unknown> }> {
  return [
    { profileId: "berlin-group-xs2a", currency: "EUR", payment: { consentId: "c-de-1", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, instructedAmount: { currency: "EUR", amount: "10.50" }, creditorName: "Creditor Ltd", transactionStatus: "ACSP" } },
    { profileId: "uk-open-banking-obie", currency: "GBP", payment: { consentId: "c-gb-1", debtorAccountId: IBAN_GB, creditorAccountId: IBAN_DE, amount: { currency: "GBP", amount: "20.00" }, creditorName: "UK Creditor", status: "AUTHORISED" } },
    { profileId: "japan-zenginkyo-openapi", currency: "JPY", payment: { consentId: "c-jp-1", debtorAccountId: "1234567", creditorAccountId: "7654321", amountMinorUnits: 1500, currency: "JPY" } },
    { profileId: "australia-cdr", currency: "AUD", payment: { consentId: "c-au-1", debtorAccountId: "123456789012", creditorAccountId: "210987654321", amountMinorUnits: 2500, currency: "AUD", status: "SETTLED" } },
    { profileId: "brazil-open-finance", currency: "BRL", payment: { consentId: "c-br-1", debtorId: "00011122233", debtorAccountId: "12345678-9", creditorAccountId: "98765432-1", amountMinorUnits: 3300, currency: "BRL" } },
    { profileId: "india-account-aggregator", currency: "INR", payment: { consentHandle: "handle-in-1", debtorAccountId: "IN1234567890", creditorAccountId: "IN0987654321", amountMinorUnits: 4400, currency: "INR" } },
    { profileId: "us-fdx-cfpb-1033", currency: "USD", payment: { consentId: "c-us-1", debtorAccountId: "US-ACCT-001", creditorAccountId: "US-ACCT-002", amountMinorUnits: 5500, currency: "USD" } },
    { profileId: "singapore-paynow-fast", currency: "SGD", payment: { consentId: "c-sg-1", debtorAccountId: "SG-ACCT-001", creditorAccountId: "SG-ACCT-002", amountMinorUnits: 6600, currency: "SGD" } },
  ];
}

describe("AWAI-4641 eight regional profiles", () => {
  it("lists all eight standards with CFPB 1033 enforcement-unverified", () => {
    assert.deepEqual(REGIONAL_PROFILES.map((p) => p.id), ["berlin-group-xs2a", "uk-open-banking-obie", "japan-zenginkyo-openapi", "australia-cdr", "brazil-open-finance", "india-account-aggregator", "us-fdx-cfpb-1033", "singapore-paynow-fast"]);
    const us = getRegionalProfile("us-fdx-cfpb-1033");
    assert.equal(us?.verificationState, "unverified-enforcement");
    for (const p of REGIONAL_PROFILES) { assert.equal(p.requiresOwner, true); if (p.id !== "us-fdx-cfpb-1033") assert.equal(p.verificationState, "hypothesis"); }
  });
});

describe("AWAI-4641 canonical normalizer", () => {
  it("maps every regional payment shape into the canonical record", () => {
    for (const entry of regionalBodies()) {
      const n = normalizeToCanonicalPayment(entry.profileId, entry.payment);
      assert.ok(["PENDING", "AUTHORISED", "SETTLED"].includes(n.status), entry.profileId + " status " + n.status);
      assert.equal(n.currency, entry.currency);
      assert.ok(n.amountMinorUnits > 0);
      assert.match(n.digest, /^[0-9a-f]{64}$/);
      assert.ok(n.consentId.length > 0);
      if (entry.profileId === "berlin-group-xs2a") assert.equal(n.amountMinorUnits, 1050);
    }
  });
  it("normalizes consent and account-information shapes", () => {
    const consent = normalizeToCanonicalConsent("india-account-aggregator", { consentHandle: "handle-1", status: "GRANTED", accountIds: [IBAN_DE], permissions: ["TRANSACTIONS"] });
    assert.equal(consent.status, "AUTHORISED");
    assert.equal(consent.consentId, "handle-1");
    const acct = normalizeToCanonicalAccountInformation("berlin-group-xs2a", { consentId: "c1", requestedIban: IBAN_DE });
    assert.equal(acct.requestedAccountId, IBAN_DE);
  });
  it("rejects missing consent, invalid amounts, floats, NaN and raw tokens", () => {
    assert.throws(() => normalizeToCanonicalPayment("berlin-group-xs2a", { debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, instructedAmount: { currency: "EUR", amount: "1.00" } }), DomainValidationError);
    assert.throws(() => normalizeToCanonicalPayment("berlin-group-xs2a", { consentId: "c1", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, amountMinorUnits: 12.5, currency: "EUR" }), DomainValidationError);
    assert.throws(() => normalizeToCanonicalPayment("berlin-group-xs2a", { consentId: "c1", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, amountMinorUnits: Number.NaN, currency: "EUR" }), DomainValidationError);
    assert.throws(() => normalizeToCanonicalPayment("berlin-group-xs2a", { consentId: "c1", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, amountMinorUnits: -5, currency: "EUR" }), DomainValidationError);
    assert.throws(() => normalizeToCanonicalPayment("japan-zenginkyo-openapi", { consentId: "c1", debtorAccountId: "12", creditorAccountId: "7654321", amountMinorUnits: 100, currency: "JPY" }), DomainValidationError);
    assert.throws(() => assertNoRawCredentials({ access_token: "x".repeat(20) }), DomainValidationError);
    assert.throws(() => normalizeToCanonicalPayment("berlin-group-xs2a", { consentId: "c1", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, amountMinorUnits: 100, currency: "EUR", access_token: "abc" }), DomainValidationError);
    assert.throws(() => normalizeToCanonicalPayment("unknown-profile", { consentId: "c1", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, amountMinorUnits: 100, currency: "EUR" }), DomainValidationError);
  });
});

describe("AWAI-4641 loopback multi-region server over real HTTP", () => {
  it("routes all eight regional payment endpoints and enforces headers and idempotency", async () => {
    const store = openBankingSqliteStore(":memory:");
    const server = await startLoopbackMultiRegionAspspServer({ store });
    try {
      assert.equal(server.port === 8788, false);
      assert.ok(server.port > 0);
      const health = await fetch(server.baseUrl + "/health");
      assert.equal(health.status, 200);
      for (const entry of regionalBodies()) {
        const res = await fetch(server.baseUrl + "/v1/regional/" + entry.profileId + "/payments", { method: "POST", headers: { "content-type": "application/json", "x-request-id": newGlobalRequestId(), "idempotency-key": "idem-" + entry.profileId }, body: JSON.stringify(entry.payment) });
        assert.equal(res.status, 201, entry.profileId);
        const body = await res.json() as Record<string, unknown>;
        assert.equal(body.regionalProfileId, entry.profileId);
        if (entry.profileId === "us-fdx-cfpb-1033") assert.equal(body.verificationState, "unverified-enforcement");
        const replay = await fetch(server.baseUrl + "/v1/regional/" + entry.profileId + "/payments", { method: "POST", headers: { "content-type": "application/json", "x-request-id": newGlobalRequestId(), "idempotency-key": "idem-" + entry.profileId }, body: JSON.stringify(entry.payment) });
        assert.equal(replay.status, 200, entry.profileId + " replay");
        const replayBody = await replay.json() as Record<string, unknown>;
        assert.equal(replayBody.idempotentReplay, true);
      }
      const noConsent = await fetch(server.baseUrl + "/v1/regional/berlin-group-xs2a/payments", { method: "POST", headers: { "content-type": "application/json", "x-request-id": newGlobalRequestId() }, body: JSON.stringify({ debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, amountMinorUnits: 100, currency: "EUR" }) });
      assert.equal(noConsent.status, 400);
      const noRequestId = await fetch(server.baseUrl + "/v1/regional/berlin-group-xs2a/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(regionalBodies()[0].payment) });
      assert.equal(noRequestId.status, 400);
      const badAmount = await fetch(server.baseUrl + "/v1/regional/berlin-group-xs2a/payments", { method: "POST", headers: { "content-type": "application/json", "x-request-id": newGlobalRequestId() }, body: JSON.stringify({ consentId: "c1", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, amountMinorUnits: 12.5, currency: "EUR" }) });
      assert.equal(badAmount.status, 400);
      const rawToken = await fetch(server.baseUrl + "/v1/regional/berlin-group-xs2a/payments", { method: "POST", headers: { "content-type": "application/json", "x-request-id": newGlobalRequestId() }, body: JSON.stringify({ consentId: "c1", debtorAccountId: IBAN_DE, creditorAccountId: IBAN_GB, amountMinorUnits: 100, currency: "EUR", token: "abc" }) });
      assert.equal(rawToken.status, 400);
      const unknownProfile = await fetch(server.baseUrl + "/v1/regional/nope/payments", { method: "POST", headers: { "content-type": "application/json", "x-request-id": newGlobalRequestId() }, body: "{}" });
      assert.equal(unknownProfile.status, 404);
      const consentRes = await fetch(server.baseUrl + "/v1/regional/india-account-aggregator/consents", { method: "POST", headers: { "content-type": "application/json", "x-request-id": newGlobalRequestId() }, body: JSON.stringify({ consentHandle: "handle-9", status: "GRANTED", accountIds: [IBAN_DE] }) });
      assert.equal(consentRes.status, 201);
      const acctRes = await fetch(server.baseUrl + "/v1/regional/berlin-group-xs2a/account-information", { method: "POST", headers: { "content-type": "application/json", "x-request-id": newGlobalRequestId(), "consent-id": "c1" }, body: JSON.stringify({ requestedIban: IBAN_DE }) });
      assert.equal(acctRes.status, 200);
      assert.equal(store.verifyAuditChain().ok, true);
    } finally { await server.close(); store.close(); }
  });
  it("persists receipts across SQLite reload", async () => {
    const dir = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "bank-global-"));
    const dbPath = join(dir, "banking.sqlite");
    const live = new LiveRegionalAspspAdapter();
    await assert.rejects(() => live.initiatePayment("us-fdx-cfpb-1033", {}), (e: unknown) => e instanceof LiveRegionalAspspGateError && e.requiresOwner === true);
    const s1 = openBankingSqliteStore(dbPath);
    const server = await startLoopbackMultiRegionAspspServer({ store: s1 });
    try {
      const res = await fetch(server.baseUrl + "/v1/regional/singapore-paynow-fast/payments", { method: "POST", headers: { "content-type": "application/json", "x-request-id": newGlobalRequestId() }, body: JSON.stringify(regionalBodies()[7].payment) });
      assert.equal(res.status, 201);
    } finally { await server.close(); s1.close(); }
    const s2 = openBankingSqliteStore(dbPath);
    try {
      assert.equal(s2.listObjects("PaymentInitiation").length, 1);
      assert.equal(s2.verifyAuditChain().ok, true);
    } finally { s2.close(); rmSync(dir, { recursive: true, force: true }); }
  });
  it("live regional adapter fails closed for every profile", async () => {
    const live = new LiveRegionalAspspAdapter();
    for (const p of REGIONAL_PROFILES) {
      await assert.rejects(() => live.initiatePayment(p.id, {}), LiveRegionalAspspGateError);
      await assert.rejects(() => live.requestAccountInformation(p.id, {}), LiveRegionalAspspGateError);
    }
  });
});
