import type {
  ActionDefinition,
  ActionMetadata,
  ActionParam,
  ActionReturnTypeForOptions,
  ApplyActionOptions,
  ApplyBatchActionOptions,
} from '@osdk/client';
import { $osdkMetadata } from '../../OntologyMetadata.js';

export namespace requestAccountInformation {
  // Represents the definition of the parameters for the action
  export type ParamsDefinition = {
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
    requestedAt: {
      displayName: 'RequestedAt';
      multiplicity: false;
      nullable: false;
      type: 'timestamp';
    };
    requestedIban: {
      displayName: 'RequestedIban';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    responseStatus: {
      displayName: 'ResponseStatus';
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
   * Creates an Open Banking account information request with egress posture enforcement per Green-Cross ADR-2608130100.
   */
  export interface Params {
    readonly canonicalTargetId?: ActionParam.PrimitiveType<'string'> | null;

    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly ontologyVerificationState?: ActionParam.PrimitiveType<'string'> | null;

    readonly repositoryAnchorId?: ActionParam.PrimitiveType<'string'> | null;

    readonly requestedAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly requestedIban: ActionParam.PrimitiveType<'string'>;

    readonly responseStatus: ActionParam.PrimitiveType<'string'>;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Creates an Open Banking account information request with egress posture enforcement per Green-Cross ADR-2608130100.
     */
    applyAction<OP extends ApplyActionOptions>(
      args: requestAccountInformation.Params,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;

    batchApplyAction<OP extends ApplyBatchActionOptions>(
      args: ReadonlyArray<requestAccountInformation.Params>,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;
  }
}

/**
 * Creates an Open Banking account information request with egress posture enforcement per Green-Cross ADR-2608130100.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"string">} [canonicalTargetId]
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"string">} [ontologyVerificationState]
 * @param {ActionParam.PrimitiveType<"string">} [repositoryAnchorId]
 * @param {ActionParam.PrimitiveType<"timestamp">} requestedAt
 * @param {ActionParam.PrimitiveType<"string">} requestedIban
 * @param {ActionParam.PrimitiveType<"string">} responseStatus
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface requestAccountInformation extends ActionDefinition<requestAccountInformation.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'requestAccountInformation';
    description: 'Creates an Open Banking account information request with egress posture enforcement per Green-Cross ADR-2608130100.';
    displayName: 'Request Account Information';
    modifiedEntities: {
      AccountInformationRequest: {
        created: true;
        modified: false;
      };
    };
    parameters: requestAccountInformation.ParamsDefinition;
    rid: 'ri.action.request-account-information';
    status: 'ACTIVE';
    type: 'action';
    unsanitizedApiName: 'request-account-information';

    signatures: requestAccountInformation.Signatures;
  };
  apiName: 'requestAccountInformation';
  type: 'action';
  unsanitizedApiName: 'request-account-information';
  osdkMetadata: typeof $osdkMetadata;
}

export const requestAccountInformation: requestAccountInformation = {
  apiName: 'requestAccountInformation',
  type: 'action',
  unsanitizedApiName: 'request-account-information',
  osdkMetadata: $osdkMetadata,
};
