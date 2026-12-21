import { createHash } from "node:crypto";

// Real domain logic for cloud-itonami/app-itonami-banking (AWAI-4630).
// Mirrors src/kotoba/banking.cljk + banking/api.cljk (Berlin Group XS2A v1.3.11).
// Pure functions only. No network, no secrets.

export class DomainValidationError extends Error {
  readonly code: string;
  constructor(code: string, message: string) { super(message); this.name = "DomainValidationError"; this.code = code; }
}

// --- IBAN (ISO 13616), matching kotoba.banking ---
export interface ParsedIban { country: string; checkDigits: string; bban: string; normalized: string }
export function normalizeIban(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.replace(/\s+/g, "").toUpperCase();
}
export function parseIban(value: unknown): ParsedIban | null {
  const n = normalizeIban(value);
  if (!n || !/^[A-Z]{2}[0-9]{2}[A-Z0-9]{1,30}$/.test(n)) return null;
  return { country: n.slice(0, 2), checkDigits: n.slice(2, 4), bban: n.slice(4), normalized: n };
}
function ibanMod97(normalized: string): number {
  const rearranged = normalized.slice(4) + normalized.slice(0, 4);
  let acc = 0;
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) acc = (acc * 100 + (code - 65 + 10)) % 97;
    else acc = (acc * 10 + (code - 48)) % 97;
  }
  return acc;
}
export function isValidIban(value: unknown): boolean {
  const p = parseIban(value);
  return p !== null && ibanMod97(p.normalized) === 1;
}
export function assertValidIban(value: unknown, field = "iban"): string {
  const p = parseIban(value);
  if (!p || ibanMod97(p.normalized) !== 1) throw new DomainValidationError("INVALID_IBAN", `Invalid IBAN (${field})`);
  return p.normalized;
}

// --- BIC (ISO 9362) helper for participant validation ---
export function isValidBic(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(value);
}

// --- Integer minor units ONLY ---
export function isValidCurrencyCode(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]{3}$/.test(value);
}
export function assertValidCurrency(value: unknown): string {
  if (!isValidCurrencyCode(value)) throw new DomainValidationError("INVALID_CURRENCY", "Currency must be ISO 4217 3-letter uppercase");
  return value;
}
export function isValidMinorUnits(value: unknown, opts: { positive?: boolean; allowZero?: boolean } = {}): value is number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || Number.isNaN(value) || !Number.isFinite(value)) return false;
  if (opts.positive) return value > 0;
  if (opts.allowZero === false) return value !== 0;
  return value >= 0;
}
export function assertMinorUnits(value: unknown, opts: { positive?: boolean; field?: string } = {}): number {
  if (!isValidMinorUnits(value, opts)) throw new DomainValidationError("INVALID_AMOUNT", `Amount must be ${opts.positive ? "positive" : "non-negative"} integer minor units, reject floats/NaN/negatives${opts.field ? ` (${opts.field})` : ""}`);
  return value;
}
/** Rejects floats/NaN/negative/non-number entry amounts fail-closed. */
export function assertLedgerEntryAmount(value: unknown): number {
  if (typeof value !== "number" || Number.isNaN(value) || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
    throw new DomainValidationError("INVALID_LEDGER_AMOUNT", "Ledger entry amount must be non-negative integer minor units");
  }
  if (!Number.isSafeInteger(value)) throw new DomainValidationError("INVALID_LEDGER_AMOUNT", "Ledger entry amount out of safe integer range");
  return value;
}

// --- Double-entry ledger: sum(debit) === sum(credit) per currency ---
export type LedgerSide = "debit" | "credit";
export interface LedgerEntryInput {
  accountId: string;
  side: LedgerSide;
  amountMinorUnits: number;
  currency: string;
  ref?: string;
}
export interface CurrencyConservation { currency: string; debitTotal: number; creditTotal: number; balanced: boolean }
export function validateLedgerEntries(entries: LedgerEntryInput[]): CurrencyConservation[] {
  if (!Array.isArray(entries) || entries.length === 0) throw new DomainValidationError("EMPTY_POSTING", "Posting requires at least one entry");
  const perCurrency = new Map<string, { debit: number; credit: number }>();
  for (const e of entries) {
    if (typeof e.accountId !== "string" || !e.accountId.trim()) throw new DomainValidationError("INVALID_ACCOUNT", "entry accountId required");
    if (e.side !== "debit" && e.side !== "credit") throw new DomainValidationError("INVALID_SIDE", "entry side must be debit|credit");
    assertLedgerEntryAmount(e.amountMinorUnits);
    assertValidCurrency(e.currency);
    const cur = perCurrency.get(e.currency) ?? { debit: 0, credit: 0 };
    if (e.side === "debit") cur.debit += e.amountMinorUnits; else cur.credit += e.amountMinorUnits;
    if (!Number.isSafeInteger(cur.debit) || !Number.isSafeInteger(cur.credit)) throw new DomainValidationError("OVERFLOW", "Ledger totals overflow safe integer");
    perCurrency.set(e.currency, cur);
  }
  return [...perCurrency.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([currency, t]) => ({ currency, debitTotal: t.debit, creditTotal: t.credit, balanced: t.debit === t.credit }));
}
export function assertBalancedPosting(entries: LedgerEntryInput[]): CurrencyConservation[] {
  const result = validateLedgerEntries(entries);
  for (const c of result) {
    if (!c.balanced) throw new DomainValidationError("UNBALANCED_POSTING", `Unbalanced ${c.currency}: debit=${c.debitTotal} credit=${c.creditTotal}`);
  }
  // A balanced posting must also have positive totals (all-zero is degenerate).
  for (const c of result) {
    if (c.debitTotal === 0 && c.creditTotal === 0) throw new DomainValidationError("EMPTY_POSTING", `Zero-amount posting in ${c.currency}`);
  }
  return result;
}
export function isBalanced(entries: LedgerEntryInput[]): boolean {
  try { assertBalancedPosting(entries); return true; } catch { return false; }
}

// --- Account balance derived strictly from posted entries ---
export interface PostedLedgerRecord {
  entityId: string;
  accountId?: string;
  postingDirection?: string;
  side?: LedgerSide;
  amountMinorUnits: number;
  currencyCode: string;
  currency?: string;
}
export function computeAccountBalanceMinor(postings: PostedLedgerRecord[], accountId: string): number {
  let balance = 0;
  for (const p of postings) {
    const acct = p.accountId;
    if (acct !== undefined && acct !== accountId) continue;
    const sideRaw = (p.side ?? p.postingDirection ?? "").toString().toLowerCase();
    assertLedgerEntryAmount(p.amountMinorUnits);
    if (sideRaw === "credit") balance += p.amountMinorUnits;
    else if (sideRaw === "debit") balance -= p.amountMinorUnits;
    else throw new DomainValidationError("INVALID_SIDE", `Unknown posting direction: ${sideRaw}`);
  }
  return balance;
}

// --- Clearing batch settlement (idempotent guard lives in store/domain fn) ---
export type ClearingBatchStatus = "pending" | "settled" | "rejected";
export interface ClearingBatchInput {
  batchId: string;
  settlementCurrency: string;
  entriesByBatch: LedgerEntryInput[];
  participantIds: string[];
}
export function verifyBatchConservation(entries: LedgerEntryInput[]): CurrencyConservation[] {
  return validateLedgerEntries(entries);
}
export function assertSettleableBatch(input: ClearingBatchInput & { currentStatus: ClearingBatchStatus }): CurrencyConservation[] {
  if (input.currentStatus === "settled") throw new DomainValidationError("DOUBLE_SETTLEMENT", `Batch ${input.batchId} already settled`);
  if (input.currentStatus === "rejected") throw new DomainValidationError("BATCH_REJECTED", `Batch ${input.batchId} rejected`);
  if (input.currentStatus !== "pending") throw new DomainValidationError("INVALID_BATCH_STATUS", `Batch status ${input.currentStatus}`);
  assertValidCurrency(input.settlementCurrency);
  if (!Array.isArray(input.participantIds) || input.participantIds.length === 0) throw new DomainValidationError("NO_PARTICIPANTS", "Clearing batch requires participants");
  // Zero-sum conservation before settling (per currency, then settlement ccy check).
  const conservation = assertBalancedPosting(input.entriesByBatch);
  for (const c of conservation) {
    if (c.currency === input.settlementCurrency && c.debitTotal !== c.creditTotal) throw new DomainValidationError("UNBALANCED_POSTING", "Settlement currency not zero-sum");
  }
  return conservation;
}
export function totalBatchAmountMinor(entries: LedgerEntryInput[]): number {
  const cons = validateLedgerEntries(entries);
  return cons.reduce((s, c) => s + c.debitTotal, 0);
}

// --- Berlin Group NextGenPSD2 XS2A v1.3.11 (mirrors banking/api.cljk) ---
export const PAYMENT_PRODUCTS = ["sepa-credit-transfers", "instant-sepa-credit-transfers", "target-2-payments", "cross-border-credit-transfers"] as const;
export type PaymentProduct = (typeof PAYMENT_PRODUCTS)[number];
export const TRANSACTION_STATUSES = ["ACCC", "ACCP", "ACSC", "ACSP", "ACTC", "ACWC", "ACWP", "RCVD", "PDNG", "RJCT", "CANC", "ACFC", "PATC", "PART"] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];
export const TRANSACTION_STATUS_DESCRIPTIONS: Readonly<Record<string, string>> = {
  ACCC: "AcceptedSettlementCompleted creditor", ACCP: "AcceptedCustomerProfile", ACSC: "AcceptedSettlementCompleted debtor",
  ACSP: "AcceptedSettlementInProcess", ACTC: "AcceptedTechnicalValidation", ACWC: "AcceptedWithChange",
  ACWP: "AcceptedWithoutPosting", RCVD: "Received", PDNG: "Pending", RJCT: "Rejected", CANC: "Cancelled",
  ACFC: "AcceptedFundsChecked", PATC: "PartiallyAcceptedTechnical", PART: "PartiallyAccepted",
};
export function isValidTransactionStatus(value: unknown): value is TransactionStatus {
  return typeof value === "string" && (TRANSACTION_STATUSES as readonly string[]).includes(value);
}
export function assertTransactionStatus(value: unknown): TransactionStatus {
  if (!isValidTransactionStatus(value)) throw new DomainValidationError("INVALID_TRANSACTION_STATUS", `Invalid XS2A transactionStatus: ${String(value)}`);
  return value;
}
// Monotonic-ish XS2A progress: RJCT/CANC terminal; RCVD precedes ACSP/PDNG precedes ACSC/ACCC.
const STATUS_RANK: Readonly<Record<string, number>> = { RCVD: 1, PDNG: 2, ACTC: 2, ACCP: 3, ACFC: 3, PATC: 3, ACWC: 3, ACWP: 3, ACSP: 4, PART: 4, ACSC: 5, ACCC: 5 };
export function canTransitionTransactionStatus(from: string, to: string): boolean {
  assertTransactionStatus(from); assertTransactionStatus(to);
  if (from === to) return true;
  if (from === "RJCT" || from === "CANC" || from === "ACSC" || from === "ACCC") return false;
  if (to === "RJCT" || to === "CANC") return true;
  const fr = STATUS_RANK[from]; const tr = STATUS_RANK[to];
  if (fr === undefined || tr === undefined) return false;
  return tr >= fr;
}
export function transitionTransactionStatus(from: string, to: string): TransactionStatus {
  assertTransactionStatus(to);
  if (!canTransitionTransactionStatus(from, to)) throw new DomainValidationError("INVALID_STATUS_TRANSITION", `Invalid XS2A status transition ${from} -> ${to}`);
  return to as TransactionStatus;
}
export const BALANCE_TYPES = ["closingBooked", "expected", "openingBooked", "interimAvailable", "interimBooked", "forwardAvailable", "nonInvoiced"] as const;
export const CASH_ACCOUNT_TYPES = ["CACC", "CARD", "CASH", "CHAR", "CISH", "COMM", "CPAC", "LLSV", "LOAN", "MGLD", "MOMA", "NREX", "ODFT", "ONDP", "OTHR", "SACC", "SLRY", "SVGS", "TAXE", "TRAN", "TRAS"] as const;
export const ACCOUNT_STATUSES = ["enabled", "deleted", "blocked"] as const;

// amountValue bridge (2 minor units assumed, mirroring api.cljk cents helpers)
export function centsToAmountValue(cents: number): string {
  if (typeof cents !== "number" || !Number.isInteger(cents) || !Number.isSafeInteger(cents)) throw new DomainValidationError("INVALID_AMOUNT", "cents must be integer");
  const neg = cents < 0;
  const c = Math.abs(cents);
  return `${neg ? "-" : ""}${Math.trunc(c / 100)}.${String(c % 100).padStart(2, "0")}`;
}
export function amountValueToCents(s: unknown): number {
  if (typeof s !== "string") throw new DomainValidationError("INVALID_AMOUNT_VALUE", "amountValue must be string");
  const m = /^(-?)([0-9]{1,14})(?:\.([0-9]{1,3}))?$/.exec(s);
  if (!m) throw new DomainValidationError("INVALID_AMOUNT_VALUE", `Invalid amountValue: ${s}`);
  const frac2 = ((m[3] ?? "0") + "00").slice(0, 2);
  const n = Number(m[2]) * 100 + Number(frac2);
  if (!Number.isSafeInteger(n)) throw new DomainValidationError("INVALID_AMOUNT_VALUE", "amountValue out of range");
  return m[1] === "-" ? -n : n;
}

export interface AccountReference { iban?: string; other?: { identification: string }; currency?: string }
export function accountToAccountReference(a: { accountId: string; currency?: string }): AccountReference {
  const ref: AccountReference = {};
  if (isValidIban(a.accountId)) ref.iban = normalizeIban(a.accountId) ?? a.accountId;
  else ref.other = { identification: a.accountId };
  if (a.currency) assertValidCurrency(a.currency), ref.currency = a.currency;
  return ref;
}
export interface Xs2aPaymentInitiationInput {
  paymentProduct: string;
  debtorAccountId: string;
  creditorAccountId: string;
  creditorName: string;
  amountMinorUnits: number;
  currency: string;
  endToEndIdentification?: string;
  instructionIdentification?: string;
  remittanceInformationUnstructured?: string;
  requestedExecutionDate?: string;
}
export function buildXs2aPaymentInitiationRequest(input: Xs2aPaymentInitiationInput): Record<string, unknown> {
  if (!(PAYMENT_PRODUCTS as readonly string[]).includes(input.paymentProduct)) throw new DomainValidationError("PRODUCT_UNKNOWN", `Unknown payment product: ${input.paymentProduct}`);
  assertValidIban(input.debtorAccountId, "debtorAccountId");
  assertValidIban(input.creditorAccountId, "creditorAccountId");
  if (typeof input.creditorName !== "string" || !input.creditorName.trim()) throw new DomainValidationError("MISSING_CREDITOR_NAME", "creditorName required");
  assertMinorUnits(input.amountMinorUnits, { positive: true });
  assertValidCurrency(input.currency);
  const body: Record<string, unknown> = {
    debtorAccount: accountToAccountReference({ accountId: input.debtorAccountId, currency: input.currency }),
    instructedAmount: { currency: input.currency, amount: centsToAmountValue(input.amountMinorUnits) },
    creditorAccount: accountToAccountReference({ accountId: input.creditorAccountId, currency: input.currency }),
    creditorName: input.creditorName,
  };
  if (input.endToEndIdentification) body.endToEndIdentification = input.endToEndIdentification;
  if (input.instructionIdentification) body.instructionIdentification = input.instructionIdentification;
  if (input.remittanceInformationUnstructured) body.remittanceInformationUnstructured = input.remittanceInformationUnstructured;
  if (input.requestedExecutionDate) body.requestedExecutionDate = input.requestedExecutionDate;
  return body;
}
export function parseXs2aPaymentInitiationRequest(body: unknown): { debtorIban: string | null; creditorIban: string | null; amountMinorUnits: number; currency: string; creditorName: string } {
  if (!body || typeof body !== "object") throw new DomainValidationError("FORMAT_ERROR", "request body must be object");
  const b = body as Record<string, unknown>;
  const debtor = b.debtorAccount as AccountReference | undefined;
  const creditor = b.creditorAccount as AccountReference | undefined;
  const instructed = b.instructedAmount as { currency?: unknown; amount?: unknown } | undefined;
  if (!debtor || !creditor || !instructed || typeof b.creditorName !== "string") throw new DomainValidationError("FORMAT_ERROR", "missing debtorAccount/instructedAmount/creditorAccount/creditorName");
  const debtorIban = debtor.iban ?? null;
  const creditorIban = creditor.iban ?? null;
  if (debtorIban) assertValidIban(debtorIban, "debtorAccount.iban");
  if (creditorIban) assertValidIban(creditorIban, "creditorAccount.iban");
  return {
    debtorIban, creditorIban,
    amountMinorUnits: amountValueToCents(instructed.amount),
    currency: assertValidCurrency(instructed.currency),
    creditorName: b.creditorName,
  };
}
export function buildXs2aPaymentResponse(paymentId: string, status: string, links?: { self?: string; status?: string }): Record<string, unknown> | null {
  if (!isValidTransactionStatus(status)) return null;
  if (typeof paymentId !== "string" || !paymentId.trim()) return null;
  const body: Record<string, unknown> = { transactionStatus: status, paymentId, _links: {} };
  const l = body._links as Record<string, unknown>;
  if (links?.self) l.self = { href: links.self };
  if (links?.status) l.status = { href: links.status };
  return body;
}
export function parseXs2aPaymentResponse(body: unknown): { paymentId: string | null; transactionStatus: string | null; valid: boolean } {
  if (!body || typeof body !== "object") return { paymentId: null, transactionStatus: null, valid: false };
  const b = body as Record<string, unknown>;
  const paymentId = typeof b.paymentId === "string" && b.paymentId ? b.paymentId : null;
  const status = typeof b.transactionStatus === "string" ? b.transactionStatus : null;
  return { paymentId, transactionStatus: status, valid: Boolean(paymentId && status && isValidTransactionStatus(status)) };
}
export function buildTppErrorResponse(codes: string[]): Record<string, unknown> {
  return { tppMessages: codes.map((code) => ({ category: "ERROR", code })) };
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const keys = Object.keys(value as Record<string, unknown>).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`).join(",")}}`;
}
export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
