export const REPO_FULL_NAME = "cloud-itonami/app-itonami-banking" as const;
export const ONTOLOGY_RID = "ri.ontology.main.ontology.cloud-itonami-app-itonami-banking-v1" as const;
export const ONTOLOGY_NAMESPACE = "cloud.itonami.itonamibanking" as const;
export const ONTOLOGY_API_NAME = "cloudItonamiAppItonamiBanking" as const;
export const ONTOLOGY_DISPLAY_NAME = "Itonami Banking Ontology" as const;
export const ONTOLOGY_SUMMARY = "Domain ontology for IBAN-identified accounts, double-entry ledger postings, clearing batches, and Open Banking payment-initiation records within the cloud-itonami monetary-intermediation platform." as const;
export const INTERFACE_API_NAME = "DomainGovernedArtifact" as const;
export const SDK_PACKAGE_NAME = "@itonami/itonami-banking-osdk/1" as const;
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
  "PaymentInitiation": "entityId",
  "AccountInformationRequest": "entityId",
  "ClearingParticipant": "entityId"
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
  "initiate-open-banking-payment": {
    "objectType": "PaymentInitiation",
    "primaryKey": "entityId"
  },
  "settle-clearing-batch": {
    "objectType": "ClearingBatch",
    "primaryKey": "entityId"
  },
  "register-clearing-participant": {
    "objectType": "ClearingParticipant",
    "primaryKey": "entityId"
  }
} as const;
export type ActionApiName = keyof typeof ACTION_BINDINGS;
