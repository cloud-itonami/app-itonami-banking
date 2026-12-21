import type { BankingSqliteStore, AuditChainVerification } from "./sqlite-store.mts";
import { computeAccountBalanceMinor, validateLedgerEntries, type LedgerEntryInput } from "./domain.mts";
export type { AuditChainVerification };

// Read-only query Functions (AWAI-4630). @osdk/maker 0.95 function discovery
// requires @foundry/functions-typescript-osdk-discovery (not a dependency
// here), so defineQuery cannot be cleanly supported. These typed read-only
// Functions are exported from runtime.mts honestly as local-inprocess.

export function getAccountBalance(store: BankingSqliteStore, ibanOrAccountId: string): { account: Record<string, unknown> | null; balanceMinorUnits: number; currency: string | null } {
  const postings = store.listObjects("LedgerPosting");
  let account: Record<string, unknown> | null = store.getObject("BankingAccount", ibanOrAccountId);
  if (!account) account = store.findByField("BankingAccount", "iban", ibanOrAccountId)[0] ?? null;
  const accountPk = account ? String((account.entityId as string) ?? ibanOrAccountId) : ibanOrAccountId;
  const related = postings.filter((p) => p.accountId === accountPk || p.entityId === accountPk || p.account === accountPk);
  const balance = related.length > 0
    ? computeAccountBalanceMinor(related.map((p) => ({ entityId: String(p.entityId ?? ""), accountId: String(p.accountId ?? accountPk), postingDirection: String(p.postingDirection ?? p.side ?? ""), side: p.side as never, amountMinorUnits: Number(p.amountMinorUnits), currencyCode: String(p.currencyCode ?? p.currency ?? "") })), accountPk)
    : 0;
  return { account, balanceMinorUnits: balance, currency: account ? String(account.currencyCode ?? account.currency ?? "") || null : null };
}
export function listLedgerPostings(store: BankingSqliteStore, accountId?: string): Array<Record<string, unknown>> {
  const all = store.listObjects("LedgerPosting");
  if (!accountId) return all;
  return all.filter((p) => p.accountId === accountId || p.entityId === accountId);
}
export function verifyBatchConservation(store: BankingSqliteStore, batchId: string): { batch: Record<string, unknown> | null; conservation: ReturnType<typeof validateLedgerEntries> } {
  const batch = store.getObject("ClearingBatch", batchId);
  const postings = store.listObjects("LedgerPosting");
  const inBatch = batch
    ? postings.filter((p) => p.clearingBatchId === batchId || (Array.isArray((batch as Record<string, unknown>).postingIds) && ((batch as Record<string, unknown>).postingIds as string[]).includes(String(p.entityId))))
    : [];
  const entries: LedgerEntryInput[] = inBatch.map((p) => ({
    accountId: String(p.accountId ?? p.entityId ?? "unknown"),
    side: (String(p.postingDirection ?? p.side ?? "").toLowerCase() === "credit" ? "credit" : "debit") as LedgerEntryInput["side"],
    amountMinorUnits: Number(p.amountMinorUnits),
    currency: String(p.currencyCode ?? p.currency ?? "EUR"),
  }));
  return { batch, conservation: entries.length ? validateLedgerEntries(entries) : [] };
}
export function verifyAuditChain(store: BankingSqliteStore): AuditChainVerification { return store.verifyAuditChain(); }
