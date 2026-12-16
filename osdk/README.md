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
