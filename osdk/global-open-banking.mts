// Eight-region Open Banking profiles, canonical normalizer, loopback
// multi-region ASPSP sandbox and fail-closed live adapter
// (AWAI-4641 Track C, app-itonami-banking).
//
// Honesty boundary (ADR-0042 / AWAI-4639, ADR-0093, ADR-2608130100): zero
// live ASPSP network calls. Profiles are structural approximations marked
// verificationState hypothesis, except us-fdx-cfpb-1033 which is explicitly
// unverified-enforcement. Raw credentials and access tokens are rejected
// and never stored. Fees are never invented.

import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import {
  DomainValidationError,
  assertMinorUnits,
  assertValidCurrency,
  assertValidIban,
  centsToAmountValue,
  isValidIban,
  normalizeIban,
  canonicalJson,
  sha256Hex,
} from "./domain.mts";
import type { BankingSqliteStore } from "./sqlite-store.mts";

export type VerificationState = "observed-primary" | "hypothesis" | "unverified-enforcement";
export type NormalizedPaymentStatus = "PENDING" | "AUTHORISED" | "SETTLED" | "REJECTED" | "EXPIRED";
export type NormalizedConsentStatus = "PENDING" | "AUTHORISED" | "REJECTED" | "EXPIRED";

export interface RegionalOpenBankingProfile {
  readonly id: string;
  readonly name: string;
  readonly countryIso3: string;
  readonly versionShape: string;
  readonly consentShape: string;
  readonly paymentShape: string;
  readonly accountInformationShape: string;
  readonly verificationState: VerificationState;
  readonly requiresOwner: true;
}

export const REGIONAL_PROFILES: readonly RegionalOpenBankingProfile[] = [
  { id: "berlin-group-xs2a", name: "Berlin Group NextGenPSD2 XS2A", countryIso3: "DEU", versionShape: "v1.3.11", consentShape: "consentId with SCA redirect/embedded (structural)", paymentShape: "sepa-credit-transfers instructedAmount (structural)", accountInformationShape: "GET accounts with Consent header (structural)", verificationState: "hypothesis", requiresOwner: true },
  { id: "uk-open-banking-obie", name: "UK Open Banking (OBIE)", countryIso3: "GBR", versionShape: "v3.1/v4.0 FAPI shape", consentShape: "OAuth2/FAPI consentId (structural)", paymentShape: "single payment initiation debtor creditor amount (structural)", accountInformationShape: "accounts and balances (structural)", verificationState: "hypothesis", requiresOwner: true },
  { id: "japan-zenginkyo-openapi", name: "Japan ZenginKyo Open API", countryIso3: "JPN", versionShape: "reference/update API shape", consentShape: "customer consent reference (structural)", paymentShape: "transfer request with accountBranch/accountNumber (structural)", accountInformationShape: "balance and transaction enquiry (structural)", verificationState: "hypothesis", requiresOwner: true },
  { id: "australia-cdr", name: "Australia Consumer Data Right (CDR)", countryIso3: "AUS", versionShape: "banking API shape", consentShape: "CDR consent arrangement (structural)", paymentShape: "CDR payment initiation (structural)", accountInformationShape: "CDR accounts and transactions (structural)", verificationState: "hypothesis", requiresOwner: true },
  { id: "brazil-open-finance", name: "Brazil Open Finance", countryIso3: "BRA", versionShape: "FAPI/Pix consent shape", consentShape: "Pix consent with cpf/cnpj scope (structural)", paymentShape: "Pix disbursement initiation (structural)", accountInformationShape: "consented account data (structural)", verificationState: "hypothesis", requiresOwner: true },
  { id: "india-account-aggregator", name: "India Account Aggregator (Sahamati)", countryIso3: "IND", versionShape: "ReBIT/Sahamati consent artifact shape", consentShape: "AA consent handle/artefact (structural)", paymentShape: "AA-mediated data request (structural)", accountInformationShape: "FIU data request/response (structural)", verificationState: "hypothesis", requiresOwner: true },
  { id: "us-fdx-cfpb-1033", name: "US FDX / CFPB Section 1033", countryIso3: "USA", versionShape: "FDX API shape", consentShape: "FDX consent token scope (structural)", paymentShape: "FDX payment initiation (structural)", accountInformationShape: "FDX accounts and transactions (structural)", verificationState: "unverified-enforcement", requiresOwner: true },
  { id: "singapore-paynow-fast", name: "Singapore MAS/ABS Open API (PayNow/FAST)", countryIso3: "SGP", versionShape: "MAS/ABS Open API shape", consentShape: "bank consent reference (structural)", paymentShape: "PayNow proxy/account transfer (structural)", accountInformationShape: "consented account enquiry (structural)", verificationState: "hypothesis", requiresOwner: true },
];

export type RegionalProfileId = (typeof REGIONAL_PROFILES)[number]["id"] | string;

export function getRegionalProfile(id: string): RegionalOpenBankingProfile | null {
  return REGIONAL_PROFILES.find((p) => p.id === id) ?? null;
}

export function assertRegionalProfile(id: unknown): RegionalOpenBankingProfile {
  if (typeof id !== "string" || !id.trim()) throw new DomainValidationError("MISSING_PROFILE", "regional profile id required");
  const p = getRegionalProfile(id);
  if (!p) throw new DomainValidationError("UNKNOWN_PROFILE", "Unknown regional profile: " + id);
  return p;
}

const FORBIDDEN_KEYS = new Set(["access_token", "accesstoken", "authorization", "cookie", "password", "token", "private_key", "privatekey", "apikey", "api_key", "secret", "passphrase", "refresh_token", "id_token", "client_secret"]);

export function assertNoRawCredentials(value: unknown, path = "body"): void {
  if (value === null || value === undefined) return;
  if (typeof value === "string") {
    if (/Bearer/.test(value) && value.length > 20) throw new DomainValidationError("RAW_CREDENTIAL_REJECTED", "Raw credential-like value rejected at " + path + " (ADR-0093)");
    return;
  }
  if (Array.isArray(value)) { value.forEach((v, i) => assertNoRawCredentials(v, path + "[" + i + "]")); return; }
  if (typeof value === "object") {
    for (const pair of Object.entries(value as Record<string, unknown>)) {
      const k = pair[0]; const v = pair[1];
      if (FORBIDDEN_KEYS.has(k.toLowerCase())) throw new DomainValidationError("RAW_CREDENTIAL_REJECTED", "Forbidden credential key rejected at " + path + "." + k + " (ADR-0093)");
      assertNoRawCredentials(v, path + "." + k);
    }
  }
}

function assertConsentId(value: unknown, field = "consentId"): string {
  if (typeof value !== "string" || !value.trim()) throw new DomainValidationError("MISSING_CONSENT", field + " required");
  return value.trim();
}

function assertAccountId(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new DomainValidationError("MISSING_ACCOUNT", field + " required");
  const trimmed = value.trim();
  if (isValidIban(trimmed)) return normalizeIban(trimmed) ?? trimmed.toUpperCase();
  if (/^[A-Za-z0-9+\- ]{4,34}$/.test(trimmed)) return trimmed;
  throw new DomainValidationError("INVALID_ACCOUNT_ID", field + " has invalid shape");
}

function normalizeAccountId(value: unknown, field: string): string {
  if (value === undefined || value === null || (typeof value === "string" && !value.trim())) throw new DomainValidationError("MISSING_ACCOUNT", field + " required");
  return assertAccountId(value, field);
}

function parseAmountToMinorUnits(amount: unknown, currency: unknown): { amountMinorUnits: number; currency: string } {
  const ccy = assertValidCurrency(currency);
  if (typeof amount === "number") { assertMinorUnits(amount, { positive: true, field: "amountMinorUnits" }); return { amountMinorUnits: amount, currency: ccy }; }
  if (typeof amount === "string") {
    const parts = amount.split(".");
    if (!/^[0-9]+(\.[0-9]{1,2})?$/.test(amount)) throw new DomainValidationError("INVALID_AMOUNT", "amount string must be decimal with at most 2 fraction digits");
    const major = Number(parts[0]);
    const minor = Number(((parts[1] ?? "") + "00").slice(0, 2));
    const total = major * 100 + minor;
    if (!Number.isSafeInteger(total) || total <= 0) throw new DomainValidationError("INVALID_AMOUNT", "amount must be positive integer minor units");
    return { amountMinorUnits: total, currency: ccy };
  }
  if (amount && typeof amount === "object") {
    const a = amount as Record<string, unknown>;
    if (typeof a.amount === "string" && typeof a.currency === "string") return parseAmountToMinorUnits(a.amount, a.currency);
    if (typeof a.amountMinorUnits === "number") { assertMinorUnits(a.amountMinorUnits, { positive: true, field: "amountMinorUnits" }); return { amountMinorUnits: a.amountMinorUnits, currency: ccy }; }
  }
  throw new DomainValidationError("INVALID_AMOUNT", "amount must be integer minor units or decimal string; floats/NaN rejected");
}

function mapPaymentStatus(raw: unknown): NormalizedPaymentStatus {
  if (raw === undefined || raw === null || raw === "") return "PENDING";
  const s = String(raw).trim().toUpperCase();
  if (["PENDING", "PDNG", "RCVD", "ACTC"].includes(s)) return "PENDING";
  if (["AUTHORISED", "AUTHORIZED", "ACSP", "ACCP", "ACFC", "PART", "PATC", "ACWP", "ACWC"].includes(s)) return "AUTHORISED";
  if (["SETTLED", "ACSC", "ACCC", "COMPLETED"].includes(s)) return "SETTLED";
  if (["REJECTED", "RJCT", "FAILED", "DECLINED"].includes(s)) return "REJECTED";
  if (["EXPIRED", "CANC", "CANCELLED", "CANCELED"].includes(s)) return "EXPIRED";
  throw new DomainValidationError("UNKNOWN_PAYMENT_STATUS", "Unknown payment status: " + String(raw));
}

function mapConsentStatus(raw: unknown): NormalizedConsentStatus {
  if (raw === undefined || raw === null || raw === "") return "PENDING";
  const s = String(raw).trim().toUpperCase();
  if (["PENDING", "REQUESTED"].includes(s)) return "PENDING";
  if (["AUTHORISED", "AUTHORIZED", "GRANTED", "APPROVED", "ACTIVE"].includes(s)) return "AUTHORISED";
  if (["REJECTED", "DECLINED", "DENIED"].includes(s)) return "REJECTED";
  if (["EXPIRED", "REVOKED", "CANCELLED", "CANCELED"].includes(s)) return "EXPIRED";
  throw new DomainValidationError("UNKNOWN_CONSENT_STATUS", "Unknown consent status: " + String(raw));
}

export interface NormalizedPaymentInitiation {
  readonly entityId: string;
  readonly regionalProfileId: string;
  readonly verificationState: VerificationState;
  readonly consentId: string;
  readonly payerAccountId: string;
  readonly payeeAccountId: string;
  readonly payeeName?: string;
  readonly amountMinorUnits: number;
  readonly currency: string;
  readonly status: NormalizedPaymentStatus;
  readonly rawStatus?: string;
  readonly endToEndId?: string;
  readonly idempotencyKey?: string;
  readonly requestId?: string;
  readonly digest: string;
}

export interface NormalizedConsent {
  readonly entityId: string;
  readonly regionalProfileId: string;
  readonly verificationState: VerificationState;
  readonly consentId: string;
  readonly status: NormalizedConsentStatus;
  readonly accountIds: readonly string[];
  readonly permissions: readonly string[];
  readonly expiresAt?: string;
  readonly digest: string;
}

export interface NormalizedAccountInformationRequest {
  readonly entityId: string;
  readonly regionalProfileId: string;
  readonly verificationState: VerificationState;
  readonly consentId: string;
  readonly requestedAccountId: string;
  readonly status: NormalizedPaymentStatus;
  readonly requestId?: string;
  readonly digest: string;
}

function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new DomainValidationError("FORMAT_ERROR", field + " must be an object");
  return value as Record<string, unknown>;
}

function pickAccountId(body: Record<string, unknown>, keys: readonly string[]): string | undefined {
  for (const k of keys) {
    const v = body[k];
    if (typeof v === "string" && v.trim()) return v;
    if (v && typeof v === "object") {
      const r = v as Record<string, unknown>;
      const inner = r.iban ?? r.identification ?? r.accountNumber ?? r.accountId ?? r.schemeIdentification;
      if (typeof inner === "string" && inner.trim()) return inner;
      const scheme = r.identificationScheme ?? r.scheme;
      void scheme;
    }
  }
  return undefined;
}

function pickPayeeName(body: Record<string, unknown>): string | undefined {
  const creditorObj = body.creditor && typeof body.creditor === "object" ? body.creditor as Record<string, unknown> : undefined;
  const payeeObj = body.payee && typeof body.payee === "object" ? body.payee as Record<string, unknown> : undefined;
  const direct = body.creditorName ?? body.payeeName ?? creditorObj?.name ?? payeeObj?.name;
  if (typeof direct === "string" && direct.trim()) return direct;
  return undefined;
}

export function normalizeToCanonicalPayment(profileId: string, body: unknown, opts: { consentId?: string; requestId?: string; idempotencyKey?: string; entityId?: string } = {}): NormalizedPaymentInitiation {
  const profile = assertRegionalProfile(profileId);
  assertNoRawCredentials(body, "payment");
  const b = asRecord(body, "payment body");
  const consentId = assertConsentId(opts.consentId ?? b.consentId ?? b.consent_id ?? b.consentReference ?? b.consentHandle ?? b.consent_handle);
  const payerRaw = pickAccountId(b, ["debtorAccountId", "payerAccountId", "debtorAccount", "payerAccount", "debtor", "payer", "fromAccount", "debitAccount", "accountNumber"]);
  const payeeRaw = pickAccountId(b, ["creditorAccountId", "payeeAccountId", "creditorAccount", "payeeAccount", "creditor", "payee", "toAccount", "creditAccount"]);
  const payerAccountId = normalizeAccountId(payerRaw, "payerAccountId");
  const payeeAccountId = normalizeAccountId(payeeRaw, "payeeAccountId");
  const instructed = b.instructedAmount ?? b.amount ?? b.paymentAmount ?? b.disbursement;
  const amountField = b.amountMinorUnits !== undefined ? { amountMinorUnits: b.amountMinorUnits } : instructed;
  const currencyRaw = b.currency ?? b.currencyCode ?? (instructed && typeof instructed === "object" ? (instructed as Record<string, unknown>).currency : undefined);
  const parsed = parseAmountToMinorUnits(amountField, currencyRaw);
  const rawStatus = b.transactionStatus ?? b.status ?? b.paymentStatus;
  const status = mapPaymentStatus(rawStatus);
  const entityId = opts.entityId ?? (typeof b.paymentId === "string" ? b.paymentId : "normalized-payment-" + sha256Hex(canonicalJson({ profileId, consentId, payerAccountId, payeeAccountId, amountMinorUnits: parsed.amountMinorUnits, currency: parsed.currency })).slice(0, 16));
  const core = { entityId, regionalProfileId: profile.id, verificationState: profile.verificationState, consentId, payerAccountId, payeeAccountId, payeeName: pickPayeeName(b), amountMinorUnits: parsed.amountMinorUnits, currency: parsed.currency, status, rawStatus: rawStatus !== undefined ? String(rawStatus) : undefined, endToEndId: typeof b.endToEndIdentification === "string" ? b.endToEndIdentification : typeof b.endToEndId === "string" ? b.endToEndId : undefined, idempotencyKey: opts.idempotencyKey, requestId: opts.requestId };
  return { ...core, digest: sha256Hex(canonicalJson(core)) };
}

export function normalizeToCanonicalConsent(profileId: string, body: unknown, opts: { entityId?: string } = {}): NormalizedConsent {
  const profile = assertRegionalProfile(profileId);
  assertNoRawCredentials(body, "consent");
  const b = asRecord(body, "consent body");
  const consentId = assertConsentId(b.consentId ?? b.consent_id ?? b.consentReference ?? b.consentHandle ?? b.consent_handle ?? b.id ?? b.arrangementId);
  const rawStatus = b.status ?? b.consentStatus ?? b.state;
  const status = mapConsentStatus(rawStatus);
  const rawAccounts = b.accountIds ?? b.accounts ?? b.accountId ?? b.debtorAccountId;
  const accountIds: string[] = [];
  if (Array.isArray(rawAccounts)) { for (const a of rawAccounts) { accountIds.push(typeof a === "string" ? normalizeAccountId(a, "accountIds") : normalizeAccountId(pickAccountId(asRecord(a, "account entry"), ["iban", "identification", "accountId", "accountNumber"]), "accountIds")); } }
  else if (rawAccounts !== undefined) { accountIds.push(normalizeAccountId(rawAccounts, "accountIds")); }
  const rawPerms = b.permissions ?? b.scopes ?? b.scope ?? b.accessScope;
  const permissions: string[] = Array.isArray(rawPerms) ? rawPerms.map((p) => String(p)) : typeof rawPerms === "string" ? rawPerms.split(/[ ,]+/).filter(Boolean) : [];
  const entityId = opts.entityId ?? ("normalized-consent-" + sha256Hex(canonicalJson({ profileId, consentId, accountIds })).slice(0, 16));
  const core = { entityId, regionalProfileId: profile.id, verificationState: profile.verificationState, consentId, status, accountIds, permissions, expiresAt: typeof b.expiresAt === "string" ? b.expiresAt : typeof b.expiryDateTime === "string" ? b.expiryDateTime : undefined };
  if (core.expiresAt !== undefined && Number.isNaN(Date.parse(core.expiresAt))) throw new DomainValidationError("INVALID_EXPIRY", "expiresAt must be an ISO timestamp");
  return { ...core, digest: sha256Hex(canonicalJson(core)) };
}

export function normalizeToCanonicalAccountInformation(profileId: string, body: unknown, opts: { consentId?: string; requestId?: string; entityId?: string } = {}): NormalizedAccountInformationRequest {
  const profile = assertRegionalProfile(profileId);
  assertNoRawCredentials(body, "accountInformation");
  const b = asRecord(body, "account information body");
  const consentId = assertConsentId(opts.consentId ?? b.consentId ?? b.consent_id ?? b.consentReference ?? b.consentHandle);
  const acctRaw = pickAccountId(b, ["requestedIban", "requestedAccountId", "accountId", "iban", "account"]);
  const requestedAccountId = normalizeAccountId(acctRaw, "requestedAccountId");
  const rawStatus = b.transactionStatus ?? b.status ?? b.responseStatus;
  const status = mapPaymentStatus(rawStatus);
  const entityId = opts.entityId ?? ("normalized-acct-info-" + sha256Hex(canonicalJson({ profileId, consentId, requestedAccountId })).slice(0, 16));
  const core = { entityId, regionalProfileId: profile.id, verificationState: profile.verificationState, consentId, requestedAccountId, status, requestId: opts.requestId };
  return { ...core, digest: sha256Hex(canonicalJson(core)) };
}

export const GLOBAL_LIVE_GATE = "ADR-0042-AWAI-4639" as const;

export class LiveRegionalAspspGateError extends Error {
  readonly requiresOwner = true as const;
  readonly gate = GLOBAL_LIVE_GATE;
  readonly regionalProfileId: string;
  constructor(message: string, regionalProfileId = "unknown") { super(message); this.name = "LiveRegionalAspspGateError"; this.regionalProfileId = regionalProfileId; }
}

export class LiveRegionalAspspAdapter {
  readonly railName = "live-regional-aspsp" as const;
  readonly requiresOwner = true as const;
  readonly gate = GLOBAL_LIVE_GATE;
  private refuse(profileId: string, operation: string): never {
    const profile = getRegionalProfile(profileId);
    throw new LiveRegionalAspspGateError("Live regional ASPSP " + operation + " refused fail-closed (" + GLOBAL_LIVE_GATE + "): requiresOwner=true; jurisdiction " + (profile ? profile.countryIso3 : "unknown") + "; ADR-0042 / AWAI-4639 regulatory requirement; zero ASPSP network call attempted", profileId);
  }
  async initiatePayment(profileId: string, _body: unknown, _ctx?: unknown): Promise<never> { return this.refuse(profileId, "payment initiation"); }
  async requestAccountInformation(profileId: string, _body: unknown, _ctx?: unknown): Promise<never> { return this.refuse(profileId, "account information"); }
  async getConsent(profileId: string, _consentId: string): Promise<never> { return this.refuse(profileId, "consent lookup"); }
}

export interface LoopbackMultiRegionOptions {
  readonly store?: BankingSqliteStore;
}

export interface LoopbackMultiRegionServer {
  readonly port: number;
  readonly baseUrl: string;
  close(): Promise<void>;
}

function errorBody(code: string, message: string): Record<string, unknown> { return { error: { code, message } }; }

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => { total += chunk.length; if (total > 262144) { reject(new DomainValidationError("BODY_TOO_LARGE", "request body too large")); req.destroy(); return; } chunks.push(chunk); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(payload) });
  res.end(payload);
}

function headerValue(req: IncomingMessage, name: string): string | undefined {
  const v = req.headers[name.toLowerCase()];
  if (Array.isArray(v)) return v[0];
  return v;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function startLoopbackMultiRegionAspspServer(opts: LoopbackMultiRegionOptions = {}): Promise<LoopbackMultiRegionServer> {
  const store = opts.store ?? null;
  const idempotency = new Map<string, { status: number; body: unknown }>();
  let counter = 0;
  const server: Server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const parts = url.pathname.split("/").filter(Boolean);
      const method = req.method ?? "GET";
      if (method === "GET" && parts.length === 1 && parts[0] === "health") { sendJson(res, 200, { ok: true, profiles: REGIONAL_PROFILES.map((p) => p.id) }); return; }
      if (parts.length < 3 || parts[0] !== "v1" || parts[1] !== "regional") { sendJson(res, 404, errorBody("NOT_FOUND", "Unknown route: " + method + " " + url.pathname)); return; }
      const profileId = decodeURIComponent(parts[2]);
      const profile = getRegionalProfile(profileId);
      if (!profile) { sendJson(res, 404, errorBody("UNKNOWN_PROFILE", "Unknown regional profile: " + profileId)); return; }
      const requestId = headerValue(req, "x-request-id") ?? headerValue(req, "x-correlation-id");
      if (method === "POST" && (!requestId || !UUID_RE.test(requestId))) { sendJson(res, 400, errorBody("MISSING_REQUEST_ID", "POST requires X-Request-ID UUID header")); return; }
      const idemKey = headerValue(req, "idempotency-key");
      if (method === "POST" && idemKey) {
        const hit = idempotency.get(profileId + ":" + idemKey);
        if (hit) { sendJson(res, 200, { ...(hit.body as Record<string, unknown>), idempotentReplay: true }); return; }
      }
      const resource = parts.slice(3).join("/");
      if (method === "POST" && resource === "payments") {
        const raw = await readBody(req);
        let body: unknown;
        try { body = raw ? JSON.parse(raw) : {}; } catch { sendJson(res, 400, errorBody("INVALID_JSON", "request body must be valid JSON")); return; }
        assertNoRawCredentials(body, "payment");
        const b = body as Record<string, unknown>;
        const consentHeader = headerValue(req, "consent-id");
        const normalized = normalizeToCanonicalPayment(profile.id, b, { consentId: consentHeader ?? (typeof b.consentId === "string" ? b.consentId : undefined), requestId, idempotencyKey: idemKey });
        counter += 1;
        const paymentId = "sandbox-payment-" + counter;
        const responseBody: Record<string, unknown> = { paymentId, transactionStatus: "RCVD", normalizedStatus: "PENDING", regionalProfileId: profile.id, verificationState: profile.verificationState, consentId: normalized.consentId, payerAccountId: normalized.payerAccountId, payeeAccountId: normalized.payeeAccountId, amountMinorUnits: normalized.amountMinorUnits, currency: normalized.currency, requestId, digest: normalized.digest };
        if (store) { store.putObject("PaymentInitiation", paymentId, { entityId: paymentId, regionalProfileId: profile.id, consentId: normalized.consentId, payerIban: normalized.payerAccountId, payeeIban: normalized.payeeAccountId, amountMinorUnits: normalized.amountMinorUnits, currencyCode: normalized.currency, transactionStatus: "RCVD", normalizedStatus: "PENDING", requestId, digest: normalized.digest }, "global-sandbox-payment"); }
        if (idemKey) idempotency.set(profile.id + ":" + idemKey, { status: 201, body: responseBody });
        sendJson(res, 201, responseBody);
        return;
      }
      if (method === "POST" && resource === "consents") {
        const raw = await readBody(req);
        let body: unknown;
        try { body = raw ? JSON.parse(raw) : {}; } catch { sendJson(res, 400, errorBody("INVALID_JSON", "request body must be valid JSON")); return; }
        assertNoRawCredentials(body, "consent");
        const normalized = normalizeToCanonicalConsent(profile.id, body);
        const responseBody: Record<string, unknown> = { consentId: normalized.consentId, status: normalized.status, regionalProfileId: profile.id, verificationState: profile.verificationState, accountIds: normalized.accountIds, permissions: normalized.permissions, digest: normalized.digest };
        if (store) { store.putObject("AccountInformationRequest", normalized.entityId, { entityId: normalized.entityId, regionalProfileId: profile.id, consentId: normalized.consentId, requestedAccountId: normalized.accountIds[0] ?? "", responseStatus: normalized.status, digest: normalized.digest }, "global-sandbox-consent"); }
        sendJson(res, 201, responseBody);
        return;
      }
      if (method === "POST" && resource === "account-information") {
        const raw = await readBody(req);
        let body: unknown;
        try { body = raw ? JSON.parse(raw) : {}; } catch { sendJson(res, 400, errorBody("INVALID_JSON", "request body must be valid JSON")); return; }
        assertNoRawCredentials(body, "accountInformation");
        const consentHeader = headerValue(req, "consent-id");
        const normalized = normalizeToCanonicalAccountInformation(profile.id, body, { consentId: consentHeader, requestId });
        const balanceMinor = 0;
        const responseBody: Record<string, unknown> = { resourceId: "sandbox-account-" + normalized.requestedAccountId.slice(-4), regionalProfileId: profile.id, verificationState: profile.verificationState, consentId: normalized.consentId, requestedAccountId: normalized.requestedAccountId, balances: [{ currency: profile.countryIso3 === "DEU" ? "EUR" : profile.countryIso3 === "GBR" ? "GBP" : profile.countryIso3 === "JPN" ? "JPY" : "XXX", amount: centsToAmountValue(balanceMinor), balanceType: "interimBooked" }], digest: normalized.digest };
        if (store) { store.putObject("AccountInformationRequest", normalized.entityId, { entityId: normalized.entityId, regionalProfileId: profile.id, consentId: normalized.consentId, requestedIban: normalized.requestedAccountId, responseStatus: "PENDING", digest: normalized.digest }, "global-sandbox-account-info"); }
        sendJson(res, 200, responseBody);
        return;
      }
      sendJson(res, 404, errorBody("NOT_FOUND", "Unknown route: " + method + " " + url.pathname));
    } catch (err) {
      if (err instanceof DomainValidationError) { sendJson(res, 400, errorBody(err.code, err.message)); return; }
      sendJson(res, 500, errorBody("INTERNAL", err instanceof Error ? err.message : String(err)));
    }
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", () => resolve()); });
  const addr = server.address() as AddressInfo;
  return {
    port: addr.port,
    baseUrl: "http://127.0.0.1:" + addr.port,
    close: () => new Promise<void>((resolve) => { server.close(() => resolve()); }),
  };
}

export function newGlobalRequestId(): string { return randomUUID(); }

export { centsToAmountValue as envelopeCentsToAmountValue };
