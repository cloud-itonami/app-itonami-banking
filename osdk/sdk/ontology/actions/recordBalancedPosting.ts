import type {
  ActionDefinition,
  ActionMetadata,
  ActionParam,
  ActionReturnTypeForOptions,
  ApplyActionOptions,
  ApplyBatchActionOptions,
} from '@osdk/client';
import { $osdkMetadata } from '../../OntologyMetadata.js';

export namespace recordBalancedPosting {
  // Represents the definition of the parameters for the action
  export type ParamsDefinition = {
    amountMinorUnits: {
      displayName: 'AmountMinorUnits';
      multiplicity: false;
      nullable: false;
      type: 'integer';
    };
    balanced: {
      displayName: 'Balanced';
      multiplicity: false;
      nullable: true;
      type: 'boolean';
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
      nullable: false;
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
    postedAt: {
      displayName: 'PostedAt';
      multiplicity: false;
      nullable: true;
      type: 'timestamp';
    };
    postingDirection: {
      displayName: 'PostingDirection';
      multiplicity: false;
      nullable: false;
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
   * Records a debit or credit posting and validates that the journal entry is balanced.
   */
  export interface Params {
    readonly amountMinorUnits: ActionParam.PrimitiveType<'integer'>;

    readonly balanced?: ActionParam.PrimitiveType<'boolean'> | null;

    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly currencyCode: ActionParam.PrimitiveType<'string'>;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly postedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly postingDirection: ActionParam.PrimitiveType<'string'>;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Records a debit or credit posting and validates that the journal entry is balanced.
     */
    applyAction<OP extends ApplyActionOptions>(
      args: recordBalancedPosting.Params,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;

    batchApplyAction<OP extends ApplyBatchActionOptions>(
      args: ReadonlyArray<recordBalancedPosting.Params>,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;
  }
}

/**
 * Records a debit or credit posting and validates that the journal entry is balanced.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"integer">} amountMinorUnits
 * @param {ActionParam.PrimitiveType<"boolean">} [balanced]
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"string">} currencyCode
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"timestamp">} [postedAt]
 * @param {ActionParam.PrimitiveType<"string">} postingDirection
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface recordBalancedPosting extends ActionDefinition<recordBalancedPosting.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'recordBalancedPosting';
    description: 'Records a debit or credit posting and validates that the journal entry is balanced.';
    displayName: 'Record Balanced Posting';
    modifiedEntities: {
      LedgerPosting: {
        created: true;
        modified: false;
      };
    };
    parameters: recordBalancedPosting.ParamsDefinition;
    rid: 'ri.action.record-balanced-posting';
    status: 'ACTIVE';
    type: 'action';
    unsanitizedApiName: 'record-balanced-posting';

    signatures: recordBalancedPosting.Signatures;
  };
  apiName: 'recordBalancedPosting';
  type: 'action';
  unsanitizedApiName: 'record-balanced-posting';
  osdkMetadata: typeof $osdkMetadata;
}

export const recordBalancedPosting: recordBalancedPosting = {
  apiName: 'recordBalancedPosting',
  type: 'action',
  unsanitizedApiName: 'record-balanced-posting',
  osdkMetadata: $osdkMetadata,
};
