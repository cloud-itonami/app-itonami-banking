<!-- Auto-generated from osdk/ontology.mts + osdk/ontology.oac.kotoba. Do not hand-edit. -->
# cloud-itonami/app-itonami-banking — Palantir OSDK & Kotoba OaC

- **Ontology RID**: `ri.ontology.main.ontology.cloud-itonami-app-itonami-banking-v1`
- **Display Name**: Banking Core Ontology
- **Verification State**: `hypothesis`
- **Canonical Interface**: `gov.DomainGovernedArtifact` (zero local interface duplication)
- **Canonical Parent Target**: `oac.SekaiShushuDomain`
- **Cross-Ontology Links (2)**: `bankingCoreToRepositoryAnchor` -> `gov.RepositoryAnchor`, `bankingCoreToCanonicalParent` -> `oac.SekaiShushuDomain`
- **Indexed Markdown Artifacts**: 4 (`osdk/docs-manifest.oac.kotoba`)

## Local ObjectTypes (6)
- `BankingAccount` (PK: `entityId`) — A monetary account record with IBAN identification, mod-97 checksum validation, and currency denomination.
- `LedgerPosting` (PK: `entityId`) — A single double-entry ledger posting with debit/credit direction, amount, and balanced-posting validation digest.
- `ClearingBatch` (PK: `entityId`) — A batch of clearing entries for settlement between participants, with lifecycle state tracking.
- `ClearingParticipant` (PK: `entityId`) — A registered participant in the clearing network with identity and operational status.
- `PaymentInitiation` (PK: `entityId`) — An Open Banking (PSD2/XS2A) payment initiation request with payer/payee accounts and execution mode.
- `AccountInformationRequest` (PK: `entityId`) — An Open Banking (PSD2/XS2A) account information request with egress posture and response status.


## AWAI-4630 — Real logic, durable store & sandbox rail

- `domain.mts` — IBAN (ISO 13616) parser + mod-97 validator matching `kotoba.banking`; double-entry enforcement (integer minor units only, reject floats/NaN/negative entry amounts, per-currency `sum(debit) === sum(credit)`, unbalanced postings rejected fail-closed); account balance derived strictly from posted entries; clearing participant/batch settlement (idempotent double-settlement guard, zero-sum verification before settling); Berlin Group NextGenPSD2 XS2A v1.3.11 builders (`paymentInitiation`, `transactionStatus` RCVD/PDNG/ACSP/ACSC/RJCT et al. matching `src/kotoba/banking/api.cljk`).
- `sqlite-store.mts` — Node 24 `node:sqlite` (`DatabaseSync`, WAL, `synchronous=FULL`, zero extra deps), atomic `BEGIN IMMEDIATE` transactions, SHA-256 hash-chained `audit_ledger` with tamper detection.
- `queries.mts` — read-only Functions `getAccountBalance`, `listLedgerPostings`, `verifyBatchConservation`, `verifyAuditChain`, exported from `runtime.mts`. `@osdk/maker` 0.95 function discovery requires `@foundry/functions-typescript-osdk-discovery`, which is not a dependency here, so these remain honest typed local-inprocess Functions.
- `rail-adapter.mts` — `LoopbackSandboxXs2aAdapter` (in-process mock ASPSP validating `X-Request-ID` + IBAN, deterministic `transactionStatus`, audit receipt in the store) and `LiveAspspXs2aAdapter` (strictly fail-closed `requiresOwner: true`, gate `ADR-0042-O1-O2-O5`, zero external egress).
- Runtime strictness — `VALIDATE_ONLY -> VALIDATE_AND_EXECUTE` requires a present matching `validationDigest` in both modes. Pass `{ dbPath }` to `createDomainOsdkRuntime()` to mirror executed records into the durable store.
- Tests — `domain-rail.test.mts` covers IBAN/ledger conservation, XS2A builders/status transitions, SQLite reload + tamper detection, sandbox roundtrip, and live fail-closed refusal. Run with `pnpm run check` on Node 24.
- Preserved — `src/kotoba/banking*.cljk` and `test/kotoba/banking*.cljk` are untouched.
