import type {
  ActionDefinition,
  ActionMetadata,
  ActionParam,
  ActionReturnTypeForOptions,
  ApplyActionOptions,
  ApplyBatchActionOptions,
} from '@osdk/client';
import { $osdkMetadata } from '../../OntologyMetadata.js';

export namespace initiateOpenBankingPayment {
  // Represents the definition of the parameters for the action
  export type ParamsDefinition = {
    amountMinorUnits: {
      displayName: 'AmountMinorUnits';
      multiplicity: false;
      nullable: false;
      type: 'integer';
    };
    canonicalTargetId: {
      displayName: 'CanonicalTargetId';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    createdAt: {
      displayName: 'CreatedAt';
      multiplicity: false;
      nullable: false;
      type: 'timestamp';
    };
    currencyCode: {
      displayName: 'CurrencyCode';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    egressPermitted: {
      displayName: 'EgressPermitted';
      multiplicity: false;
      nullable: false;
      type: 'boolean';
    };
    entityId: {
      displayName: 'EntityId';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    executionMode: {
      displayName: 'ExecutionMode';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    governanceStatus: {
      displayName: 'GovernanceStatus';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    initiatedAt: {
      displayName: 'InitiatedAt';
      multiplicity: false;
      nullable: true;
      type: 'timestamp';
    };
    ontologyVerificationState: {
      displayName: 'OntologyVerificationState';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    payeeIban: {
      displayName: 'PayeeIban';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    payerIban: {
      displayName: 'PayerIban';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    repositoryAnchorId: {
      displayName: 'RepositoryAnchorId';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    updatedAt: {
      displayName: 'UpdatedAt';
      multiplicity: false;
      nullable: true;
      type: 'timestamp';
    };
    validationDigest: {
      displayName: 'ValidationDigest';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
  };

  /**
   * Initiates an Open Banking (PSD2/XS2A) payment with payer/payee IBAN validation and execution mode selection.
   */
  export interface Params {
    readonly amountMinorUnits: ActionParam.PrimitiveType<'integer'>;

    readonly canonicalTargetId?: ActionParam.PrimitiveType<'string'> | null;

    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly currencyCode?: ActionParam.PrimitiveType<'string'> | null;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly initiatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly ontologyVerificationState?: ActionParam.PrimitiveType<'string'> | null;

    readonly payeeIban: ActionParam.PrimitiveType<'string'>;

    readonly payerIban: ActionParam.PrimitiveType<'string'>;

    readonly repositoryAnchorId?: ActionParam.PrimitiveType<'string'> | null;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Initiates an Open Banking (PSD2/XS2A) payment with payer/payee IBAN validation and execution mode selection.
     */
    applyAction<OP extends ApplyActionOptions>(
      args: initiateOpenBankingPayment.Params,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;

    batchApplyAction<OP extends ApplyBatchActionOptions>(
      args: ReadonlyArray<initiateOpenBankingPayment.Params>,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;
  }
}

/**
 * Initiates an Open Banking (PSD2/XS2A) payment with payer/payee IBAN validation and execution mode selection.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"integer">} amountMinorUnits
 * @param {ActionParam.PrimitiveType<"string">} [canonicalTargetId]
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"string">} [currencyCode]
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"timestamp">} [initiatedAt]
 * @param {ActionParam.PrimitiveType<"string">} [ontologyVerificationState]
 * @param {ActionParam.PrimitiveType<"string">} payeeIban
 * @param {ActionParam.PrimitiveType<"string">} payerIban
 * @param {ActionParam.PrimitiveType<"string">} [repositoryAnchorId]
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface initiateOpenBankingPayment extends ActionDefinition<initiateOpenBankingPayment.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'initiateOpenBankingPayment';
    description: 'Initiates an Open Banking (PSD2/XS2A) payment with payer/payee IBAN validation and execution mode selection.';
    displayName: 'Initiate Open Banking Payment';
    modifiedEntities: {
      PaymentInitiation: {
        created: true;
        modified: false;
      };
    };
    parameters: initiateOpenBankingPayment.ParamsDefinition;
    rid: 'ri.action.initiate-open-banking-payment';
    status: 'ACTIVE';
    type: 'action';
    unsanitizedApiName: 'initiate-open-banking-payment';

    signatures: initiateOpenBankingPayment.Signatures;
  };
  apiName: 'initiateOpenBankingPayment';
  type: 'action';
  unsanitizedApiName: 'initiate-open-banking-payment';
  osdkMetadata: typeof $osdkMetadata;
}

export const initiateOpenBankingPayment: initiateOpenBankingPayment = {
  apiName: 'initiateOpenBankingPayment',
  type: 'action',
  unsanitizedApiName: 'initiate-open-banking-payment',
  osdkMetadata: $osdkMetadata,
};
