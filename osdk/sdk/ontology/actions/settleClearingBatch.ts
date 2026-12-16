import type {
  ActionDefinition,
  ActionMetadata,
  ActionParam,
  ActionReturnTypeForOptions,
  ApplyActionOptions,
  ApplyBatchActionOptions,
} from '@osdk/client';
import { $osdkMetadata } from '../../OntologyMetadata.js';

export namespace settleClearingBatch {
  // Represents the definition of the parameters for the action
  export type ParamsDefinition = {
    batchStatus: {
      displayName: 'BatchStatus';
      multiplicity: false;
      nullable: false;
      type: 'string';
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
    ontologyVerificationState: {
      displayName: 'OntologyVerificationState';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    repositoryAnchorId: {
      displayName: 'RepositoryAnchorId';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    settledAt: {
      displayName: 'SettledAt';
      multiplicity: false;
      nullable: true;
      type: 'timestamp';
    };
    settlementCurrency: {
      displayName: 'SettlementCurrency';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    totalAmountMinorUnits: {
      displayName: 'TotalAmountMinorUnits';
      multiplicity: false;
      nullable: false;
      type: 'integer';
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
   * Transitions a clearing batch from IN_TRANSIT to SETTLED with settlement timestamp recording.
   */
  export interface Params {
    readonly batchStatus: ActionParam.PrimitiveType<'string'>;

    readonly canonicalTargetId?: ActionParam.PrimitiveType<'string'> | null;

    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly ontologyVerificationState?: ActionParam.PrimitiveType<'string'> | null;

    readonly repositoryAnchorId?: ActionParam.PrimitiveType<'string'> | null;

    readonly settledAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly settlementCurrency: ActionParam.PrimitiveType<'string'>;

    readonly totalAmountMinorUnits: ActionParam.PrimitiveType<'integer'>;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Transitions a clearing batch from IN_TRANSIT to SETTLED with settlement timestamp recording.
     */
    applyAction<OP extends ApplyActionOptions>(
      args: settleClearingBatch.Params,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;

    batchApplyAction<OP extends ApplyBatchActionOptions>(
      args: ReadonlyArray<settleClearingBatch.Params>,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;
  }
}

/**
 * Transitions a clearing batch from IN_TRANSIT to SETTLED with settlement timestamp recording.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"string">} batchStatus
 * @param {ActionParam.PrimitiveType<"string">} [canonicalTargetId]
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"string">} [ontologyVerificationState]
 * @param {ActionParam.PrimitiveType<"string">} [repositoryAnchorId]
 * @param {ActionParam.PrimitiveType<"timestamp">} [settledAt]
 * @param {ActionParam.PrimitiveType<"string">} settlementCurrency
 * @param {ActionParam.PrimitiveType<"integer">} totalAmountMinorUnits
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface settleClearingBatch extends ActionDefinition<settleClearingBatch.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'settleClearingBatch';
    description: 'Transitions a clearing batch from IN_TRANSIT to SETTLED with settlement timestamp recording.';
    displayName: 'Settle Clearing Batch';
    modifiedEntities: {
      ClearingBatch: {
        created: true;
        modified: false;
      };
    };
    parameters: settleClearingBatch.ParamsDefinition;
    rid: 'ri.action.settle-clearing-batch';
    status: 'ACTIVE';
    type: 'action';
    unsanitizedApiName: 'settle-clearing-batch';

    signatures: settleClearingBatch.Signatures;
  };
  apiName: 'settleClearingBatch';
  type: 'action';
  unsanitizedApiName: 'settle-clearing-batch';
  osdkMetadata: typeof $osdkMetadata;
}

export const settleClearingBatch: settleClearingBatch = {
  apiName: 'settleClearingBatch',
  type: 'action',
  unsanitizedApiName: 'settle-clearing-batch',
  osdkMetadata: $osdkMetadata,
};
