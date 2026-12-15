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
    batchReference: {
      displayName: 'BatchReference';
      multiplicity: false;
      nullable: false;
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
    settled: {
      displayName: 'Settled';
      multiplicity: false;
      nullable: true;
      type: 'boolean';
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
   * Marks a clearing batch as settled and finalizes the settlement contract.
   */
  export interface Params {
    readonly batchReference: ActionParam.PrimitiveType<'string'>;

    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly currencyCode: ActionParam.PrimitiveType<'string'>;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly settled?: ActionParam.PrimitiveType<'boolean'> | null;

    readonly totalAmountMinorUnits: ActionParam.PrimitiveType<'integer'>;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Marks a clearing batch as settled and finalizes the settlement contract.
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
 * Marks a clearing batch as settled and finalizes the settlement contract.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"string">} batchReference
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"string">} currencyCode
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"boolean">} [settled]
 * @param {ActionParam.PrimitiveType<"integer">} totalAmountMinorUnits
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface settleClearingBatch extends ActionDefinition<settleClearingBatch.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'settleClearingBatch';
    description: 'Marks a clearing batch as settled and finalizes the settlement contract.';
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
