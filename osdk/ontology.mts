import {
  type InterfaceType,
  type ObjectType,
  OntologyEntityTypeEnum,
  defineCreateObjectAction,
  defineLink,
  defineObject,
  importOntologyEntity,
  importSharedPropertyType,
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

// Canonical SharedPropertyTypes imported from com-junkawasaki/west-manifest governance-core (zero local duplication)
export const sptValidationDigest = importSharedPropertyType({
  apiName: "validationDigest",
  packageName: "gov",
  typeHint: "string",
});
export const sptExecutionMode = importSharedPropertyType({
  apiName: "executionMode",
  packageName: "gov",
  typeHint: "string",
});
export const sptEgressPermitted = importSharedPropertyType({
  apiName: "egressPermitted",
  packageName: "gov",
  typeHint: "boolean",
});
export const sptGovernanceStatus = importSharedPropertyType({
  apiName: "governanceStatus",
  packageName: "gov",
  typeHint: "string",
});

// Canonical InterfaceType imported from west-manifest.governance-core
export const extDomainGovernedArtifact = {
  __type: OntologyEntityTypeEnum.INTERFACE_TYPE,
  apiName: "gov.DomainGovernedArtifact",
  displayMetadata: {
    displayName: "DomainGovernedArtifact",
    description: "Canonical governed artifact interface imported from west-manifest governance-core.",
  },
  status: { type: "active" as const },
  extendsInterfaces: [],
  links: [],
  propertiesV2: {
    "gov.validationDigest": { required: true, sharedPropertyType: sptValidationDigest },
    "gov.executionMode": { required: true, sharedPropertyType: sptExecutionMode },
    "gov.egressPermitted": { required: true, sharedPropertyType: sptEgressPermitted },
    "gov.governanceStatus": { required: true, sharedPropertyType: sptGovernanceStatus },
  },
  propertiesV3: {
    "gov.validationDigest": { required: true, sharedPropertyType: sptValidationDigest },
    "gov.executionMode": { required: true, sharedPropertyType: sptExecutionMode },
    "gov.egressPermitted": { required: true, sharedPropertyType: sptEgressPermitted },
    "gov.governanceStatus": { required: true, sharedPropertyType: sptGovernanceStatus },
  },
} as const;
importOntologyEntity(extDomainGovernedArtifact as unknown as Parameters<typeof importOntologyEntity>[0]);

// Canonical parent ObjectTypes imported for cross-ontology defineLink
export const extRepositoryAnchor = {
  __type: OntologyEntityTypeEnum.OBJECT_TYPE,
  apiName: "gov.RepositoryAnchor",
  displayName: "Repository Anchor",
  pluralDisplayName: "Repository Anchors",
  primaryKeyPropertyApiName: "repoId",
  titlePropertyApiName: "repoId",
  properties: [
    { apiName: "repoId", type: "string", displayName: "Repository ID" },
    { apiName: "org", type: "string", displayName: "Owned Organization" },
    { apiName: "verificationState", type: "string", displayName: "Verification State" },
  ],
} as const;
importOntologyEntity(extRepositoryAnchor as unknown as Parameters<typeof importOntologyEntity>[0]);

export const extCanonicalParent = {
  __type: OntologyEntityTypeEnum.OBJECT_TYPE,
  apiName: "oac.SekaiShushuDomain",
  displayName: "Sekai Shushu Domain",
  pluralDisplayName: "Sekai Shushu Domains",
  primaryKeyPropertyApiName: "domainId",
  titlePropertyApiName: "domainId",
  properties: [
    { apiName: "domainId", type: "string", displayName: "Canonical Parent ID" },
    { apiName: "canonicalCode", type: "string", displayName: "Canonical Code" },
  ],
} as const;
importOntologyEntity(extCanonicalParent as unknown as Parameters<typeof importOntologyEntity>[0]);

const interfaceMapping = [
  {
    implements: extDomainGovernedArtifact as unknown as InterfaceType,
    propertyMapping: [
      { interfaceProperty: "gov.validationDigest", mapsTo: "validationDigest" },
      { interfaceProperty: "gov.executionMode", mapsTo: "executionMode" },
      { interfaceProperty: "gov.egressPermitted", mapsTo: "egressPermitted" },
      { interfaceProperty: "gov.governanceStatus", mapsTo: "governanceStatus" },
    ],
  },
];

export const objBankingAccount = defineObject({
  apiName: "BankingAccount",
  displayName: "Banking Account",
  pluralDisplayName: "Banking Accounts",
  description: "A monetary account record with IBAN identification, mod-97 checksum validation, and currency denomination.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    iban: str(),
    currencyCode: str(),
    balanceMinorUnits: int(),
    accountStatus: str(),
    openedAt: ts(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objLedgerPosting = defineObject({
  apiName: "LedgerPosting",
  displayName: "Ledger Posting",
  pluralDisplayName: "Ledger Postings",
  description: "A single double-entry ledger posting with debit/credit direction, amount, and balanced-posting validation digest.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    postingDirection: str(),
    amountMinorUnits: int(),
    currencyCode: str(),
    postedAt: ts(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objClearingBatch = defineObject({
  apiName: "ClearingBatch",
  displayName: "Clearing Batch",
  pluralDisplayName: "Clearing Batchs",
  description: "A batch of clearing entries for settlement between participants, with lifecycle state tracking.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    batchStatus: str(),
    totalAmountMinorUnits: int(),
    settlementCurrency: str(),
    settledAt: ts(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objClearingParticipant = defineObject({
  apiName: "ClearingParticipant",
  displayName: "Clearing Participant",
  pluralDisplayName: "Clearing Participants",
  description: "A registered participant in the clearing network with identity and operational status.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    participantName: str(),
    participantStatus: str(),
    registeredAt: ts(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objPaymentInitiation = defineObject({
  apiName: "PaymentInitiation",
  displayName: "Payment Initiation",
  pluralDisplayName: "Payment Initiations",
  description: "An Open Banking (PSD2/XS2A) payment initiation request with payer/payee accounts and execution mode.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    payerIban: str(),
    payeeIban: str(),
    amountMinorUnits: int(),
    currencyCode: str(),
    initiatedAt: ts(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objAccountInformationRequest = defineObject({
  apiName: "AccountInformationRequest",
  displayName: "Account Information Request",
  pluralDisplayName: "Account Information Requests",
  description: "An Open Banking (PSD2/XS2A) account information request with egress posture and response status.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    requestedIban: str(),
    responseStatus: str(),
    requestedAt: ts(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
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

export const linkClearingBatchParticipants = defineLink({
  apiName: "clearingBatchParticipants",
  one: {
    object: objClearingBatch,
    metadata: {
      apiName: "participants",
      displayName: "participants",
      pluralDisplayName: "participants",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objClearingParticipant,
    metadata: {
      apiName: "clearingBatch",
      displayName: "clearingBatch",
      pluralDisplayName: "clearingBatch",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkPaymentInitiationAccounts = defineLink({
  apiName: "paymentInitiationAccounts",
  one: {
    object: objPaymentInitiation,
    metadata: {
      apiName: "bankingAccounts",
      displayName: "bankingAccounts",
      pluralDisplayName: "bankingAccounts",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objBankingAccount,
    metadata: {
      apiName: "paymentInitiation",
      displayName: "paymentInitiation",
      pluralDisplayName: "paymentInitiation",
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
      apiName: "bankingAccounts",
      displayName: "bankingAccounts",
      pluralDisplayName: "bankingAccounts",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objBankingAccount,
    metadata: {
      apiName: "accountInformationRequest",
      displayName: "accountInformationRequest",
      pluralDisplayName: "accountInformationRequest",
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
      apiName: "clearingBatches",
      displayName: "clearingBatches",
      pluralDisplayName: "clearingBatches",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objClearingBatch,
    metadata: {
      apiName: "ledgerPosting",
      displayName: "ledgerPosting",
      pluralDisplayName: "ledgerPosting",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkToRepositoryAnchor = defineLink({
  apiName: "bankingCoreToRepositoryAnchor",
  one: {
    object: extRepositoryAnchor as unknown as ObjectType,
    metadata: {
      apiName: "bankingCoreGovernedRecords",
      displayName: "bankingCoreGovernedRecords",
      pluralDisplayName: "bankingCoreGovernedRecords",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objBankingAccount,
    metadata: {
      apiName: "repositoryAnchor",
      displayName: "repositoryAnchor",
      pluralDisplayName: "repositoryAnchor",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "repositoryAnchorId",
});

export const linkToCanonicalParent = defineLink({
  apiName: "bankingCoreToCanonicalParent",
  one: {
    object: extCanonicalParent as unknown as ObjectType,
    metadata: {
      apiName: "bankingCoreDomainItems",
      displayName: "bankingCoreDomainItems",
      pluralDisplayName: "bankingCoreDomainItems",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objBankingAccount,
    metadata: {
      apiName: "canonicalDomain",
      displayName: "canonicalDomain",
      pluralDisplayName: "canonicalDomain",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "canonicalTargetId",
});

export const actionOpenBankingAccount = defineCreateObjectAction({
  objectType: objBankingAccount,
  apiName: "open-banking-account",
  displayName: "Open Banking Account",
  description: "Opens a new banking account with IBAN mod-97 checksum validation and initial currency denomination.",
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
  description: "Records a double-entry ledger posting with SHA-256 validation digest binding balanced-posting verification.",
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

export const actionRegisterClearingParticipant = defineCreateObjectAction({
  objectType: objClearingParticipant,
  apiName: "register-clearing-participant",
  displayName: "Register Clearing Participant",
  description: "Registers a new participant in the clearing network with identity verification and operational status assignment.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    participantName: reqStr(),
    participantStatus: reqStr(),
    registeredAt: reqTs(),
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
  description: "Transitions a clearing batch from IN_TRANSIT to SETTLED with settlement timestamp recording.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    batchStatus: reqStr(),
    totalAmountMinorUnits: reqInt(),
    settlementCurrency: reqStr(),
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
  description: "Initiates an Open Banking (PSD2/XS2A) payment with payer/payee IBAN validation and execution mode selection.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    payerIban: reqStr(),
    payeeIban: reqStr(),
    amountMinorUnits: reqInt(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionRequestAccountInformation = defineCreateObjectAction({
  objectType: objAccountInformationRequest,
  apiName: "request-account-information",
  displayName: "Request Account Information",
  description: "Creates an Open Banking account information request with egress posture enforcement per Green-Cross ADR-2608130100.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    requestedIban: reqStr(),
    responseStatus: reqStr(),
    requestedAt: reqTs(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});
