import {
  defineCreateObjectAction,
  defineInterface,
  defineLink,
  defineObject,
  defineSharedPropertyType,
} from "@osdk/maker";

const str = () => ({ type: "string" as const });
const int = () => ({ type: "integer" as const });
const dbl = () => ({ type: "double" as const });
const bool = () => ({ type: "boolean" as const });
const ts = () => ({ type: "timestamp" as const });

const oneOf = (values: readonly string[]) => ({
  type: "oneOf" as const,
  oneOf: values.map((value) => ({
    label: value,
    value: { type: "string" as const, string: value },
  })),
});

const reqStr = () => ({ customParameterType: "string" as const, required: true });
const reqInt = () => ({ customParameterType: "integer" as const, required: true });
const reqDbl = () => ({ customParameterType: "double" as const, required: true });
const reqBool = () => ({ customParameterType: "boolean" as const, required: true });
const reqTs = () => ({ customParameterType: "timestamp" as const, required: true });
const reqChoice = (values: readonly string[]) => ({
  customParameterType: "string" as const,
  required: true,
  allowedValues: oneOf(values),
});

export const sptValidationDigest = defineSharedPropertyType({
  apiName: "validationDigest",
  displayName: "Validation Digest",
  type: "string",
  description: "SHA-256 digest binding VALIDATE_ONLY admission to VALIDATE_AND_EXECUTE.",
});
export const sptExecutionMode = defineSharedPropertyType({
  apiName: "executionMode",
  displayName: "Execution Mode",
  type: "string",
  description: "Palantir OSDK governed execution mode.",
});
export const sptEgressPermitted = defineSharedPropertyType({
  apiName: "egressPermitted",
  displayName: "Egress Permitted",
  type: "boolean",
  description: "Green-Cross ADR-2608130100 egress posture (false by default).",
});
export const sptGovernanceStatus = defineSharedPropertyType({
  apiName: "governanceStatus",
  displayName: "Governance Status",
  type: "string",
  description: "Fail-closed OSDK governance state.",
});

export const domainGovernedArtifact = defineInterface({
  apiName: "DomainGovernedArtifact",
  displayName: "DomainGovernedArtifact",
  description: "Common governed interface for cloud-itonami/app-itonami-banking under ADR-2608130100 and ADR-0093.",
  properties: {
    validationDigest: sptValidationDigest,
    executionMode: sptExecutionMode,
    egressPermitted: sptEgressPermitted,
    governanceStatus: sptGovernanceStatus,
  },
});

const interfaceMapping = [
  {
    implements: domainGovernedArtifact,
    propertyMapping: [
      { interfaceProperty: "validationDigest", mapsTo: "validationDigest" },
      { interfaceProperty: "executionMode", mapsTo: "executionMode" },
      { interfaceProperty: "egressPermitted", mapsTo: "egressPermitted" },
      { interfaceProperty: "governanceStatus", mapsTo: "governanceStatus" },
    ],
  },
];

export const objBankingAccount = defineObject({
  apiName: "BankingAccount",
  displayName: "Banking Account",
  pluralDisplayName: "Banking Accounts",
  description: "An account record identified by an ISO 13616 IBAN with mod-97 checksum validation, holding balance in the smallest unit of the account currency.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    iban: str(),
    currencyCode: str(),
    balanceMinorUnits: int(),
    accountType: str(),
    openedAt: ts(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objLedgerPosting = defineObject({
  apiName: "LedgerPosting",
  displayName: "Ledger Posting",
  pluralDisplayName: "Ledger Postings",
  description: "A single debit or credit entry within the double-entry ledger, validated for balanced postings.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    postingDirection: str(),
    amountMinorUnits: int(),
    currencyCode: str(),
    postedAt: ts(),
    balanced: bool(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objClearingBatch = defineObject({
  apiName: "ClearingBatch",
  displayName: "Clearing Batch",
  pluralDisplayName: "Clearing Batchs",
  description: "A settlement batch contract that aggregates ledger postings for clearing and settlement between banking actors.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    batchReference: str(),
    totalAmountMinorUnits: int(),
    currencyCode: str(),
    settled: bool(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objPaymentInitiation = defineObject({
  apiName: "PaymentInitiation",
  displayName: "Payment Initiation",
  pluralDisplayName: "Payment Initiations",
  description: "An Open Banking (PSD2/XS2A) payment-initiation request record constructed by kotoba.banking.api.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    debtorIban: str(),
    creditorIban: str(),
    amountMinorUnits: int(),
    currencyCode: str(),
    remittanceReference: str(),
    initiatedAt: ts(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objAccountInformationRequest = defineObject({
  apiName: "AccountInformationRequest",
  displayName: "Account Information Request",
  pluralDisplayName: "Account Information Requests",
  description: "An Open Banking (PSD2/XS2A) account-information request record used to retrieve account details.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    targetIban: str(),
    requestedAt: ts(),
    responseReceived: bool(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objClearingParticipant = defineObject({
  apiName: "ClearingParticipant",
  displayName: "Clearing Participant",
  pluralDisplayName: "Clearing Participants",
  description: "A banking actor (e.g. cloud-itonami-6419 or cloud-itonami-isic-6493) that participates in clearing and settlement.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    participantId: str(),
    participantName: str(),
    active: bool(),
    registeredAt: ts(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const linkAccountLedgerPostings = defineLink({
  apiName: "accountLedgerPostings",
  one: {
    object: objBankingAccount,
    metadata: {
      apiName: "ledgerPostings",
      displayName: "ledgerPostings",
      pluralDisplayName: "ledgerPostings",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objLedgerPosting,
    metadata: {
      apiName: "account",
      displayName: "account",
      pluralDisplayName: "account",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkLedgerPostingsClearingBatch = defineLink({
  apiName: "ledgerPostingsClearingBatch",
  one: {
    object: objLedgerPosting,
    metadata: {
      apiName: "clearingBatch",
      displayName: "clearingBatch",
      pluralDisplayName: "clearingBatch",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objClearingBatch,
    metadata: {
      apiName: "ledgerPostings",
      displayName: "ledgerPostings",
      pluralDisplayName: "ledgerPostings",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkPaymentInitiationAccount = defineLink({
  apiName: "paymentInitiationAccount",
  one: {
    object: objPaymentInitiation,
    metadata: {
      apiName: "debtorAccount",
      displayName: "debtorAccount",
      pluralDisplayName: "debtorAccount",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objBankingAccount,
    metadata: {
      apiName: "paymentInitiations",
      displayName: "paymentInitiations",
      pluralDisplayName: "paymentInitiations",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkAccountInformationRequestAccount = defineLink({
  apiName: "accountInformationRequestAccount",
  one: {
    object: objAccountInformationRequest,
    metadata: {
      apiName: "targetAccount",
      displayName: "targetAccount",
      pluralDisplayName: "targetAccount",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objBankingAccount,
    metadata: {
      apiName: "accountInformationRequests",
      displayName: "accountInformationRequests",
      pluralDisplayName: "accountInformationRequests",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkClearingParticipantBatch = defineLink({
  apiName: "clearingParticipantBatch",
  one: {
    object: objClearingParticipant,
    metadata: {
      apiName: "clearingBatches",
      displayName: "clearingBatches",
      pluralDisplayName: "clearingBatches",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objClearingBatch,
    metadata: {
      apiName: "participant",
      displayName: "participant",
      pluralDisplayName: "participant",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const actionOpenBankingAccount = defineCreateObjectAction({
  objectType: objBankingAccount,
  apiName: "open-banking-account",
  displayName: "Open Banking Account",
  description: "Opens a new banking account with IBAN mod-97 checksum validation and initial balance in minor currency units.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    iban: reqStr(),
    currencyCode: reqStr(),
    balanceMinorUnits: reqInt(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionRecordBalancedPosting = defineCreateObjectAction({
  objectType: objLedgerPosting,
  apiName: "record-balanced-posting",
  displayName: "Record Balanced Posting",
  description: "Records a debit or credit posting and validates that the journal entry is balanced.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    postingDirection: reqStr(),
    amountMinorUnits: reqInt(),
    currencyCode: reqStr(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionInitiateOpenBankingPayment = defineCreateObjectAction({
  objectType: objPaymentInitiation,
  apiName: "initiate-open-banking-payment",
  displayName: "Initiate Open Banking Payment",
  description: "Constructs an Open Banking (PSD2/XS2A) payment-initiation request between debtor and creditor IBANs.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    debtorIban: reqStr(),
    creditorIban: reqStr(),
    amountMinorUnits: reqInt(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionSettleClearingBatch = defineCreateObjectAction({
  objectType: objClearingBatch,
  apiName: "settle-clearing-batch",
  displayName: "Settle Clearing Batch",
  description: "Marks a clearing batch as settled and finalizes the settlement contract.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    batchReference: reqStr(),
    totalAmountMinorUnits: reqInt(),
    currencyCode: reqStr(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionRegisterClearingParticipant = defineCreateObjectAction({
  objectType: objClearingParticipant,
  apiName: "register-clearing-participant",
  displayName: "Register Clearing Participant",
  description: "Registers a new banking actor as a clearing participant for settlement.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    participantId: reqStr(),
    participantName: reqStr(),
    active: reqBool(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});
