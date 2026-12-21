import { createHash, randomUUID } from "node:crypto";
import {
  assertValidIban, buildXs2aPaymentInitiationRequest, centsToAmountValue,
  type TransactionStatus, type Xs2aPaymentInitiationInput,
} from "./domain.mts";
import type { BankingSqliteStore } from "./sqlite-store.mts";

// Open Banking XS2A rail adapters (AWAI-4630).
// Sandbox: in-process mock ASPSP on loopback semantics (no sockets, no egress).
// Live ASPSP: strictly fail-closed (ADR-0042 O1/O2/O5).

export const RAIL_GATE = "ADR-0042-O1-O2-O5" as const;
export class RailGateError extends Error {
  readonly requiresOwner = true as const;
  readonly gate = RAIL_GATE;
  constructor(message: string) { super(message); this.name = "RailGateError"; }
}
export interface Xs2aRequestContext { requestId: string; consentId?: string; tppRedirectUri?: string }
export interface Xs2aPaymentResult {
  paymentId: string;
  transactionStatus: TransactionStatus;
  requestId: string;
  body: Record<string, unknown>;
  auditDigest: string;
}
export interface Xs2aAccountInfoResult { resourceId: string; iban: string; currency: string; balances: Array<{ currency: string; amount: string; balanceType: string }>; requestId: string }
export interface OpenBankingXs2aAdapter {
  readonly railName: string;
  initiatePayment(input: Xs2aPaymentInitiationInput, ctx: Xs2aRequestContext): Promise<Xs2aPaymentResult>;
  requestAccountInformation(iban: string, ctx: Xs2aRequestContext): Promise<Xs2aAccountInfoResult>;
  getPaymentStatus(paymentId: string): Promise<{ paymentId: string; transactionStatus: TransactionStatus } | null>;
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function assertRequestId(ctx: Xs2aRequestContext): void {
  if (!ctx || typeof ctx.requestId !== "string" || !UUID_RE.test(ctx.requestId)) {
    const err = new Error("X-Request-ID must be a UUID") as Error & { code?: string };
    err.code = "FORMAT_ERROR";
    throw err;
  }
}
export class LoopbackSandboxXs2aAdapter implements OpenBankingXs2aAdapter {
  readonly railName = "loopback-sandbox-xs2a" as const;
  private store: BankingSqliteStore | null;
  private payments = new Map<string, TransactionStatus>();
  private counter = 0;
  constructor(opts: { store?: BankingSqliteStore } = {}) { this.store = opts.store ?? null; }
  async initiatePayment(input: Xs2aPaymentInitiationInput, ctx: Xs2aRequestContext): Promise<Xs2aPaymentResult> {
    assertRequestId(ctx);
    const body = buildXs2aPaymentInitiationRequest(input); // validates IBANs, product, amount
    assertValidIban(input.debtorAccountId, "debtorAccountId");
    this.counter += 1;
    const paymentId = `sandbox-payment-${this.counter}`;
    const status: TransactionStatus = "ACSP";
    this.payments.set(paymentId, status);
    const responseBody: Record<string, unknown> = {
      transactionStatus: status, paymentId,
      _links: { self: { href: `/v1/payments/${paymentId}` }, status: { href: `/v1/payments/${paymentId}/status` } },
    };
    const auditDigest = createHash("sha256").update(JSON.stringify({ requestId: ctx.requestId, paymentId, status, body })).digest("hex");
    if (this.store) {
      this.store.putObject("PaymentInitiation", paymentId, {
        entityId: paymentId, payerIban: input.debtorAccountId, payeeIban: input.creditorAccountId,
        amountMinorUnits: input.amountMinorUnits, currencyCode: input.currency,
        transactionStatus: status, requestId: ctx.requestId, auditDigest,
      }, "xs2a-sandbox-initiate");
    }
    return { paymentId, transactionStatus: status, requestId: ctx.requestId, body: responseBody, auditDigest };
  }
  async requestAccountInformation(iban: string, ctx: Xs2aRequestContext): Promise<Xs2aAccountInfoResult> {
    assertRequestId(ctx);
    const normalized = assertValidIban(iban, "requestedIban");
    const resourceId = `sandbox-account-${normalized.slice(-4)}`;
    // Deterministic sandbox balance derived from request (never a live lookup).
    const seed = createHash("sha256").update(normalized).digest("hex");
    const cents = Number.parseInt(seed.slice(0, 6), 16) % 100000;
    return { resourceId, iban: normalized, currency: "EUR", balances: [{ currency: "EUR", amount: centsToAmountValue(cents), balanceType: "interimBooked" }], requestId: ctx.requestId };
  }
  async getPaymentStatus(paymentId: string): Promise<{ paymentId: string; transactionStatus: TransactionStatus } | null> {
    const s = this.payments.get(paymentId);
    return s ? { paymentId, transactionStatus: s } : null;
  }
}
export class LiveAspspXs2aAdapter implements OpenBankingXs2aAdapter {
  readonly railName = "live-aspsp-xs2a" as const;
  async initiatePayment(_input: Xs2aPaymentInitiationInput, _ctx: Xs2aRequestContext): Promise<Xs2aPaymentResult> {
    throw new RailGateError(`Live ASPSP payment initiation refused fail-closed (${RAIL_GATE}): requiresOwner=true; zero external egress`);
  }
  async requestAccountInformation(_iban: string, _ctx: Xs2aRequestContext): Promise<Xs2aAccountInfoResult> {
    throw new RailGateError(`Live ASPSP account information refused fail-closed (${RAIL_GATE}): requiresOwner=true; zero external egress`);
  }
  async getPaymentStatus(_paymentId: string): Promise<{ paymentId: string; transactionStatus: TransactionStatus } | null> {
    throw new RailGateError(`Live ASPSP status lookup refused fail-closed (${RAIL_GATE}): requiresOwner=true; zero external egress`);
  }
}
export function newRequestId(): string { return randomUUID(); }
