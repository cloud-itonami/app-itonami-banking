import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient, type Client } from "@osdk/client";
import {
  ACTION_BINDINGS,
  CREDENTIAL_CARDS_ADR,
  GREEN_CROSS_ADR,
  OBJECT_TYPE_PRIMARY_KEYS,
  ONTOLOGY_API_NAME,
  ONTOLOGY_NAMESPACE,
  ONTOLOGY_RID,
  REPO_FULL_NAME,
  RESERVED_YATAVERSE_PORT,
  type ActionApiName,
  type ExecutionMode,
} from "./constants.mts";
import { $Actions, $Interfaces, $Objects, $ontologyRid } from "./sdk/dist/index.js";
import { openBankingSqliteStore, BankingSqliteStore } from "./sqlite-store.mts";
import { getAccountBalance, listLedgerPostings, verifyBatchConservation, verifyAuditChain } from "./queries.mts";
import { assertValidIban, isValidIban, isValidBic, assertValidCurrency, assertLedgerEntryAmount, assertBalancedPosting, assertSettleableBatch, isValidTransactionStatus, DomainValidationError, type LedgerEntryInput } from "./domain.mts";

const osdkDir = import.meta.dirname;
const SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{16,}\b/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  /\blin_api_[A-Za-z0-9_]{16,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /-----BEGIN (?:RSA |EC |ED25519 |OPENSSH )?PRIVATE KEY-----/,
];

const FORBIDDEN_CREDENTIAL_KEYS = new Set([
  "privatekey",
  "private_key",
  "passphrase",
  "secret",
  "apikey",
  "api_key",
  "password",
  "token",
  "accesstoken",
  "access_token",
  "authorization",
  "cookie",
]);

export { $Actions, $Interfaces, $Objects, $ontologyRid };
export { getAccountBalance, listLedgerPostings, verifyBatchConservation, verifyAuditChain };
export { openBankingSqliteStore, BankingSqliteStore };
export {
  REGIONAL_PROFILES,
  GLOBAL_LIVE_GATE,
  LiveRegionalAspspGateError,
  LiveRegionalAspspAdapter,
  startLoopbackMultiRegionAspspServer,
  normalizeToCanonicalPayment,
  normalizeToCanonicalConsent,
  normalizeToCanonicalAccountInformation,
  assertNoRawCredentials,
  getRegionalProfile,
  assertRegionalProfile,
  newGlobalRequestId,
} from "./global-open-banking.mts";
export type {
  VerificationState,
  NormalizedPaymentStatus,
  NormalizedConsentStatus,
  RegionalOpenBankingProfile,
  NormalizedPaymentInitiation,
  NormalizedConsent,
  NormalizedAccountInformationRequest,
  LoopbackMultiRegionServer,
} from "./global-open-banking.mts";

export interface ActionReceipt {
  readonly actionApiName: ActionApiName;
  readonly objectType: string;
  readonly primaryKeyValue: string;
  readonly executionMode: ExecutionMode;
  readonly validationDigest: string;
  readonly egressPermitted: boolean;
  readonly recordedAt: string;
}

export interface OsdkActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly receipt?: ActionReceipt;
  readonly record?: Record<string, unknown>;
}

export function computeValidationDigest(payload: Record<string, unknown>): string {
  const sorted: Record<string, unknown> = {};
  for (const k of Object.keys(payload).sort()) {
    if (k !== "validationDigest" && k !== "executionMode") sorted[k] = payload[k];
  }
  return createHash("sha256").update(JSON.stringify(sorted)).digest("hex");
}

export function assertGreenCrossSafe(params: Record<string, unknown>): void {
  if (params.egressPermitted === true) {
    throw new Error(`Green-Cross violation (${GREEN_CROSS_ADR}): egressPermitted=true rejected fail-closed`);
  }
  for (const [k, v] of Object.entries(params)) {
    if (FORBIDDEN_CREDENTIAL_KEYS.has(k.toLowerCase())) {
      throw new Error(`Credential Cards violation (${CREDENTIAL_CARDS_ADR}): forbidden key "${k}"`);
    }
    if (typeof v === "string") {
      for (const re of SECRET_PATTERNS) {
        if (re.test(v)) {
          throw new Error(`Credential Cards violation (${CREDENTIAL_CARDS_ADR}): secret pattern in "${k}"`);
        }
      }
    }
  }
}


// --- Domain validation wired into executeAction (AWAI-4630 review fix) ---
function domainFail2(message: string): never { throw new DomainValidationError("DOMAIN_VALIDATION", message); }
function strField2(params: Record<string, unknown>, ...names: string[]): string | undefined {
  for (const n of names) { const v = params[n]; if (typeof v === "string" && v.length > 0) return v; }
  return undefined;
}
function validateBankingDomainAction(
  actionApiName: ActionApiName,
  params: Record<string, unknown>,
  lookup: (objectType: string, pk: string) => Record<string, unknown> | null,
  listAll: (objectType: string) => Array<Record<string, unknown>>,
): void {
  switch (actionApiName) {
    case "open-banking-account": {
      const iban = strField2(params, "iban");
      if (iban !== undefined) assertValidIban(iban, "iban");
      const ccy = strField2(params, "currencyCode", "currency");
      if (ccy !== undefined) assertValidCurrency(ccy);
      if (params.balanceMinorUnits !== undefined) assertLedgerEntryAmount(params.balanceMinorUnits);
      break;
    }
    case "record-balanced-posting": {
      // Single-entry form (ontology action): postingDirection + amountMinorUnits + currencyCode.
      // Balanced-posting form: entries[] / postings[] with debit+credit legs.
      const entriesRaw = (params.entries ?? params.postings) as Array<Record<string, unknown>> | undefined;
      if (Array.isArray(entriesRaw) && entriesRaw.length > 0) {
        const entries: LedgerEntryInput[] = entriesRaw.map((e, i) => {
          const sideRaw = String(e.side ?? e.postingDirection ?? "").toLowerCase();
          if (sideRaw !== "debit" && sideRaw !== "credit") domainFail2(`entries[${i}] side must be debit|credit`);
          assertLedgerEntryAmount(e.amountMinorUnits ?? e.amount);
          assertValidCurrency(String(e.currencyCode ?? e.currency ?? ""));
          return { accountId: String(e.accountId ?? e.account ?? params.accountId ?? `entry-${i}`), side: sideRaw as LedgerEntryInput["side"], amountMinorUnits: Number(e.amountMinorUnits ?? e.amount), currency: String(e.currencyCode ?? e.currency ?? params.currencyCode ?? "") };
        });
        assertBalancedPosting(entries); // rejects unbalanced fail-closed
      } else {
        const dir = strField2(params, "postingDirection", "side");
        if (dir !== undefined && dir.toLowerCase() !== "debit" && dir.toLowerCase() !== "credit") domainFail2(`Invalid postingDirection: ${dir}`);
        if (params.amountMinorUnits !== undefined) assertLedgerEntryAmount(params.amountMinorUnits);
        const ccy = strField2(params, "currencyCode", "currency");
        if (ccy !== undefined) assertValidCurrency(ccy);
        // If counterpart legs are stored, verify the account still conserves;
        // a lone leg is allowed only when no legs exist yet for that account (fixtures).
        const acct = strField2(params, "accountId", "account");
        if (acct !== undefined && dir !== undefined && params.amountMinorUnits !== undefined && ccy !== undefined) {
          const legs = listAll("LedgerPosting").filter((r) => (r.accountId === acct || r.entityId === acct));
          if (legs.length > 0) {
            const all = [...legs, params];
            const mapped: LedgerEntryInput[] = all.map((e) => ({ accountId: String(e.accountId ?? acct), side: (String(e.postingDirection ?? e.side ?? "").toLowerCase() === "credit" ? "credit" : "debit") as LedgerEntryInput["side"], amountMinorUnits: Number(e.amountMinorUnits), currency: String(e.currencyCode ?? e.currency ?? ccy) }));
            const cons = assertBalancedPosting(mapped);
            void cons;
          }
        }
      }
      break;
    }
    case "register-clearing-participant": {
      const bic = strField2(params, "bicCode", "bic", "participantBic");
      if (bic !== undefined && !isValidBic(bic)) domainFail2(`Invalid BIC in register-clearing-participant: ${bic}`);
      const iban = strField2(params, "iban", "participantIban");
      if (iban !== undefined && !isValidIban(iban)) domainFail2("Invalid IBAN in register-clearing-participant");
      break;
    }
    case "settle-clearing-batch": {
      const ccy = strField2(params, "settlementCurrency", "currencyCode", "currency");
      if (ccy !== undefined) assertValidCurrency(ccy);
      if (params.totalAmountMinorUnits !== undefined) assertLedgerEntryAmount(params.totalAmountMinorUnits);
      const pk = params.entityId as string;
      const existing = typeof pk === "string" ? lookup("ClearingBatch", pk) : null;
      const status = strField2(params, "batchStatus", "status") ?? (existing ? String(existing.batchStatus ?? existing.status ?? "") : undefined);
      const isSettling = status === undefined || /settl/i.test(status) || status === "pending";
      if (existing) {
        const cur = String(existing.batchStatus ?? existing.status ?? "");
        if (/settl/i.test(cur)) domainFail2(`Clearing batch ${pk} already settled (double settlement rejected)`);
      }
      if (isSettling) {
        const batchId = pk;
        const legs = listAll("LedgerPosting").filter((r) => r.clearingBatchId === batchId);
        if (legs.length > 0) {
          const entries: LedgerEntryInput[] = legs.map((e) => ({ accountId: String(e.accountId ?? e.entityId ?? "unknown"), side: (String(e.postingDirection ?? e.side ?? "").toLowerCase() === "credit" ? "credit" : "debit") as LedgerEntryInput["side"], amountMinorUnits: Number(e.amountMinorUnits), currency: String(e.currencyCode ?? e.currency ?? ccy ?? "EUR") }));
          assertBalancedPosting(entries);
        }
        const declaredTotal = params.totalAmountMinorUnits;
        if (declaredTotal !== undefined && legs.length > 0) {
          const entries2: LedgerEntryInput[] = legs.map((e) => ({ accountId: String(e.accountId ?? e.entityId ?? "unknown"), side: (String(e.postingDirection ?? e.side ?? "").toLowerCase() === "credit" ? "credit" : "debit") as LedgerEntryInput["side"], amountMinorUnits: Number(e.amountMinorUnits), currency: String(e.currencyCode ?? e.currency ?? ccy ?? "EUR") }));
          const { totalBatchAmountMinor } = { totalBatchAmountMinor: (es: LedgerEntryInput[]) => es.filter((x) => x.side === "debit").reduce((s, x) => s + x.amountMinorUnits, 0) };
          if (totalBatchAmountMinor(entries2) !== Number(declaredTotal)) domainFail2(`Clearing batch total mismatch: declared ${declaredTotal}`);
        }
        void assertSettleableBatch;
      }
      break;
    }
    case "initiate-open-banking-payment": {
      for (const f of ["payerIban", "creditorIban", "debtorIban", "payeeIban", "iban"]) {
        const v = strField2(params, f);
        if (v !== undefined) assertValidIban(v, f);
      }
      if (params.amountMinorUnits !== undefined) { assertLedgerEntryAmount(params.amountMinorUnits); if (Number(params.amountMinorUnits) <= 0) domainFail2("amountMinorUnits must be positive"); }
      const ccy = strField2(params, "currencyCode", "currency");
      if (ccy !== undefined) assertValidCurrency(ccy);
      const ts = strField2(params, "transactionStatus");
      if (ts !== undefined && !isValidTransactionStatus(ts)) domainFail2(`Invalid XS2A transactionStatus: ${ts}`);
      break;
    }
    case "request-account-information": {
      const iban = strField2(params, "requestedIban", "iban");
      if (iban !== undefined) assertValidIban(iban, "requestedIban");
      break;
    }
    default: break;
  }
}

export function createDomainOsdkRuntime(opts: { dbPath?: string } = {}) {
  const durableStore: BankingSqliteStore | null = opts.dbPath !== undefined ? openBankingSqliteStore(opts.dbPath) : null;
  const stores = new Map<string, Map<string, Record<string, unknown>>>();
  for (const objectType of Object.keys(OBJECT_TYPE_PRIMARY_KEYS)) {
    stores.set(objectType, new Map());
  }
  const receipts: ActionReceipt[] = [];

  const localClient: Client = createClient("http://127.0.0.1:0", $ontologyRid, async () => "local-inprocess");

  function executeAction(
    actionApiName: ActionApiName,
    mode: ExecutionMode,
    params: Record<string, unknown>,
  ): OsdkActionResult {
    const binding = ACTION_BINDINGS[actionApiName];
    if (!binding) {
      return { ok: false, reason: `Unknown action: ${String(actionApiName)}` };
    }
    try {
      assertGreenCrossSafe(params);
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : String(err) };
    }
    const pkVal = params[binding.primaryKey];
    if (typeof pkVal !== "string" || !pkVal.trim()) {
      return { ok: false, reason: `Missing required primary key "${binding.primaryKey}"` };
    }
    const expectedDigest = computeValidationDigest(params);
    const lookupExisting2 = (objectType: string, pk: string): Record<string, unknown> | null => {
      const mem = stores.get(objectType)?.get(pk);
      if (mem) return mem;
      if (durableStore) { try { return durableStore.getObject(objectType, pk); } catch { return null; } }
      return null;
    };
    const listAll2 = (objectType: string): Array<Record<string, unknown>> => {
      if (durableStore) { try { return durableStore.listObjects(objectType); } catch { return Array.from(stores.get(objectType)?.values() ?? []); } }
      return Array.from(stores.get(objectType)?.values() ?? []);
    };
    try {
      validateBankingDomainAction(actionApiName, params, lookupExisting2, listAll2);
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : String(err), receipt: { actionApiName, objectType: binding.objectType, primaryKeyValue: pkVal, executionMode: mode, validationDigest: expectedDigest, egressPermitted: false, recordedAt: new Date().toISOString() } };
    }
    if (mode === "VALIDATE_AND_EXECUTE") {
      if (typeof params.validationDigest !== "string" || params.validationDigest.length === 0) {
        return { ok: false, reason: "Missing validationDigest: VALIDATE_AND_EXECUTE requires digest from VALIDATE_ONLY receipt" };
      }
      if (params.validationDigest !== expectedDigest) {
        return { ok: false, reason: "Validation digest mismatch between VALIDATE_ONLY and execute payload" };
      }
    } else if (typeof params.validationDigest === "string" && params.validationDigest.length > 0 && params.validationDigest !== expectedDigest) {
      return { ok: false, reason: "Validation digest mismatch between VALIDATE_ONLY and execute payload" };
    }

    const store = stores.get(binding.objectType);
    if (!store) {
      return { ok: false, reason: `Unregistered objectType store: ${binding.objectType}` };
    }
    if (store.has(pkVal) || lookupExisting2(binding.objectType, pkVal) !== null) {
      return { ok: false, reason: `Duplicate ${binding.objectType} primary key: ${pkVal}` };
    }

    const receipt: ActionReceipt = {
      actionApiName,
      objectType: binding.objectType,
      primaryKeyValue: pkVal,
      executionMode: mode,
      validationDigest: expectedDigest,
      egressPermitted: false,
      recordedAt: new Date().toISOString(),
    };

    if (mode === "VALIDATE_ONLY") {
      return { ok: true, receipt };
    }

    const record: Record<string, unknown> = {
      ...params,
      __apiName: binding.objectType,
      __primaryKey: pkVal,
      egressPermitted: false,
      executionMode: mode,
      validationDigest: expectedDigest,
      governanceStatus: "recorded",
      updatedAt: receipt.recordedAt,
    };
    store.set(pkVal, record);
    durableStore?.putObject(binding.objectType, pkVal, record, actionApiName);
    receipts.push(receipt);
    return { ok: true, receipt, record };
  }

  function listObjects(objectType: string): Array<Record<string, unknown>> {
    // Durable store is the read source when present (reopen returns persisted records).
    if (durableStore) {
      try { return durableStore.listObjects(objectType); } catch { return Array.from(stores.get(objectType)?.values() ?? []); }
    }
    return Array.from(stores.get(objectType)?.values() ?? []);
  }

  return {
    repo: REPO_FULL_NAME,
    ontologyRid: ONTOLOGY_RID,
    sdkOntologyRid: $ontologyRid,
    namespace: ONTOLOGY_NAMESPACE,
    ontologyApiName: ONTOLOGY_API_NAME,
    reservedYataversePort: RESERVED_YATAVERSE_PORT,
    client: localClient,
    executeAction,
    listObjects,
    getReceipts: () => [...receipts],
    durableStore,
    closeDurableStore: () => durableStore?.close(),
    queries: durableStore ? { getAccountBalance: (ibanOrId: string) => getAccountBalance(durableStore, ibanOrId), listLedgerPostings: (accountId?: string) => listLedgerPostings(durableStore, accountId), verifyBatchConservation: (batchId: string) => verifyBatchConservation(durableStore, batchId), verifyAuditChain: () => verifyAuditChain(durableStore) } : null,
  };
}

export function getSchemaSummary() {
  const ontPath = join(osdkDir, "ontology.json");
  const raw = JSON.parse(readFileSync(ontPath, "utf8")) as {
    ontology?: {
      objectTypes?: Record<string, unknown>;
      actionTypes?: Record<string, unknown>;
      linkTypes?: Record<string, unknown>;
      interfaceTypes?: Record<string, unknown>;
    };
    importedOntology?: {
      objectTypes?: Record<string, unknown>;
      interfaceTypes?: Record<string, unknown>;
    };
  };
  const ont = raw.ontology ?? {};
  const imp = raw.importedOntology ?? {};
  const linkEntries = Object.values(ont.linkTypes ?? {}) as Array<{
    linkType?: {
      definition?: {
        oneToMany?: {
          objectTypeRidOneSide?: string;
          objectTypeRidManySide?: string;
        };
      };
    };
  }>;
  const crossLinks = linkEntries
    .filter((entry) => {
      const oneObj = entry?.linkType?.definition?.oneToMany?.objectTypeRidOneSide ?? "";
      const manyObj = entry?.linkType?.definition?.oneToMany?.objectTypeRidManySide ?? "";
      return /^(gov|oac)./.test(oneObj) || /^(gov|oac)./.test(manyObj);
    })
    .map((entry) => entry?.linkType?.definition?.oneToMany?.objectTypeRidOneSide ?? "");
  const kotobaOacPath = join(osdkDir, "ontology.oac.kotoba");
  const docsManifestPath = join(osdkDir, "docs-manifest.oac.kotoba");
  return {
    repo: REPO_FULL_NAME,
    ontologyRid: ONTOLOGY_RID,
    ontologyNamespace: ONTOLOGY_NAMESPACE,
    ontologyApiName: ONTOLOGY_API_NAME,
    objectTypes: Object.keys(ont.objectTypes ?? {}),
    actionTypes: Object.keys(ont.actionTypes ?? {}),
    linkTypes: Object.keys(ont.linkTypes ?? {}),
    interfaceTypes: Object.keys(ont.interfaceTypes ?? {}),
    importedInterfaceTypes: Object.keys(imp.interfaceTypes ?? {}),
    importedObjectTypes: Object.keys(imp.objectTypes ?? {}),
    crossOntologyLinks: crossLinks,
    kotobaOacPresent: existsSync(kotobaOacPath),
    docsManifestPresent: existsSync(docsManifestPath),
    adrs: { greenCross: GREEN_CROSS_ADR, credentialCards: CREDENTIAL_CARDS_ADR },
    reservedYataversePort: RESERVED_YATAVERSE_PORT,
  };
}
