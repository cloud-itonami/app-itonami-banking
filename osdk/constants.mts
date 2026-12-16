export const REPO_FULL_NAME = "cloud-itonami/app-itonami-banking" as const;
export const ONTOLOGY_RID = "ri.ontology.main.ontology.cloud-itonami-app-itonami-banking-v1" as const;
export const ONTOLOGY_NAMESPACE = "cloud.itonami.bankingcore" as const;
export const ONTOLOGY_API_NAME = "cloudItonamiAppItonamiBanking" as const;
export const ONTOLOGY_DISPLAY_NAME = "Banking Core Ontology" as const;
export const ONTOLOGY_SUMMARY = "Ontology for banking accounts, double-entry ledger postings, clearing batches, and Open Banking payment initiation and account information requests." as const;
export const INTERFACE_API_NAME = "gov.DomainGovernedArtifact" as const;
export const CROSS_ONTOLOGY_MODE = true as const;
export const ONTOLOGY_VERIFICATION_STATE = "hypothesis" as const;
export const CANONICAL_PARENT_OBJECT = "oac.SekaiShushuDomain" as const;
export const CANONICAL_PARENT_INTERFACE = "gov.DomainGovernedArtifact" as const;
export const IMPORTED_ONTOLOGY_REFS = ["west-manifest.governance-core (gov.DomainGovernedArtifact, gov.RepositoryAnchor)","itonami.oac.keisan.shushu (oac.SekaiShushuDomain)"] as const;
export const CROSS_ONTOLOGY_LINKS = [
  {
    "apiName": "bankingCoreToRepositoryAnchor",
    "fromObject": "BankingAccount",
    "targetObject": "gov.RepositoryAnchor",
    "targetOntology": "west-manifest.governance-core",
    "foreignKey": "repositoryAnchorId"
  },
  {
    "apiName": "bankingCoreToCanonicalParent",
    "fromObject": "BankingAccount",
    "targetObject": "oac.SekaiShushuDomain",
    "targetOntology": "itonami.oac.keisan.shushu",
    "foreignKey": "canonicalTargetId"
  }
] as const;
export const MD_DOCS_INDEXED = 4 as const;
export const SDK_PACKAGE_NAME = "@itonami/banking-core-osdk/1" as const;
export const GREEN_CROSS_ADR = "ADR-2608130100" as const;
export const CREDENTIAL_CARDS_ADR = "ADR-0093" as const;
export const RESERVED_YATAVERSE_PORT = 8788 as const;

export const EXECUTION_MODES = ["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"] as const;
export type ExecutionMode = (typeof EXECUTION_MODES)[number];

export const GOVERNANCE_STATUSES = ["admitted", "passed", "recorded", "blocked"] as const;
export type GovernanceStatus = (typeof GOVERNANCE_STATUSES)[number];

export const OBJECT_TYPE_PRIMARY_KEYS = {
  "BankingAccount": "entityId",
  "LedgerPosting": "entityId",
  "ClearingBatch": "entityId",
  "ClearingParticipant": "entityId",
  "PaymentInitiation": "entityId",
  "AccountInformationRequest": "entityId"
} as const;
export const ACTION_BINDINGS = {
  "open-banking-account": {
    "objectType": "BankingAccount",
    "primaryKey": "entityId"
  },
  "record-balanced-posting": {
    "objectType": "LedgerPosting",
    "primaryKey": "entityId"
  },
  "register-clearing-participant": {
    "objectType": "ClearingParticipant",
    "primaryKey": "entityId"
  },
  "settle-clearing-batch": {
    "objectType": "ClearingBatch",
    "primaryKey": "entityId"
  },
  "initiate-open-banking-payment": {
    "objectType": "PaymentInitiation",
    "primaryKey": "entityId"
  },
  "request-account-information": {
    "objectType": "AccountInformationRequest",
    "primaryKey": "entityId"
  }
} as const;
export type ActionApiName = keyof typeof ACTION_BINDINGS;
