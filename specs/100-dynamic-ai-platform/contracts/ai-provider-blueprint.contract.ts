/**
 * Interface Contracts: Dynamic AI Provider Blueprints, Schemas & Protocol Engines
 * Feature: 100-dynamic-ai-platform
 */

import type {
  AIExecutionRequestContract,
  AIExecutionResultContract,
  AIHealthCheckResultContract,
  AIStreamDeltaContract,
  StructuredOutputSpecContract,
} from './ai-gateway-routing.contract';

export type AIProtocolFamilyContract =
  | 'google_gemini'
  | 'openai_compatible'
  | 'anthropic_messages'
  | 'custom_http';

export type AICapabilityContract =
  | 'text_completion'
  | 'chat_stream'
  | 'structured_json'
  | 'vision'
  | 'pdf';

export type AIFieldTypeContract =
  | 'text'
  | 'password'
  | 'url'
  | 'number'
  | 'select'
  | 'boolean'
  | 'textarea'
  | 'json';

export type AIStreamFormatContract = 'sse_json' | 'ndjson' | 'none';

export interface AIProviderFieldOptionContract {
  readonly value: string;
  readonly labelEn: string;
  readonly labelAr: string;
}

export interface AIProviderFieldValidationContract {
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly pattern?: string;
  readonly min?: number;
  readonly max?: number;
  readonly enumOptions?: readonly AIProviderFieldOptionContract[];
}

export interface AIProviderFieldDescriptorContract {
  readonly key: string;
  readonly labelEn: string;
  readonly labelAr: string;
  readonly fieldType: AIFieldTypeContract;
  readonly secret: boolean;
  readonly required: boolean;
  readonly defaultValue?: unknown;
  readonly placeholder?: string;
  readonly helpTextEn?: string;
  readonly helpTextAr?: string;
  readonly validation?: AIProviderFieldValidationContract;
}

export type AIProviderAuthMappingContract =
  | { readonly type: 'bearer_header'; readonly credentialKey: string; readonly headerName?: string }
  | { readonly type: 'header_key'; readonly headerName: string; readonly credentialKey: string }
  | { readonly type: 'query_param'; readonly paramName: string; readonly credentialKey: string }
  | { readonly type: 'none' };

export interface AIProviderMappingConfigContract {
  readonly endpointPaths: {
    readonly textOrChat: string;
    readonly structuredJson?: string;
    readonly modelsList?: string;
    readonly healthCheck?: string;
  };
  readonly auth: AIProviderAuthMappingContract;
  readonly staticHeaders?: Readonly<Record<string, string>>;
  readonly requestMapping: {
    readonly supportsStrictJsonSchema?: boolean;
    readonly bodyTemplate?: Readonly<Record<string, unknown>>;
    readonly structuredBodyTemplate?: Readonly<Record<string, unknown>>;
  };
  readonly responseMapping: {
    readonly contentPath: string;
    readonly streamDeltaPath?: string;
    readonly streamFormat?: AIStreamFormatContract;
    readonly finishReasonPath?: string;
    readonly promptTokensPath?: string;
    readonly completionTokensPath?: string;
    readonly totalTokensPath?: string;
    readonly errorMessagePath?: string;
  };
  readonly modelsDiscovery?: {
    readonly listPath: string;
    readonly modelIdPath: string;
    readonly displayNamePath?: string;
  };
  readonly healthCheck: {
    readonly method: 'GET' | 'POST';
    readonly path: string;
    readonly expectedStatuses: readonly number[];
  };
}

export interface AIModelCatalogEntryContract {
  readonly modelId: string;
  readonly displayName: string;
  readonly capabilities?: readonly AICapabilityContract[];
  readonly contextWindow?: number;
  readonly maxOutputTokens?: number;
  readonly inputCostPer1M?: number;
  readonly outputCostPer1M?: number;
}

export interface AIProviderBlueprintContract {
  readonly id: string;
  readonly providerKey: string;
  readonly displayName: string;
  readonly displayNameAr: string;
  readonly protocolFamily: AIProtocolFamilyContract;
  readonly description: string | null;
  readonly isBuiltIn: boolean;
  readonly isActive: boolean;
  readonly credentialSchema: readonly AIProviderFieldDescriptorContract[];
  readonly modelConfigSchema: readonly AIProviderFieldDescriptorContract[];
  readonly mappingConfig: AIProviderMappingConfigContract;
  readonly availableModels: readonly AIModelCatalogEntryContract[];
  readonly capabilities: readonly AICapabilityContract[];
}

export interface AIProtocolExecuteParamsContract {
  readonly provider: AIProviderBlueprintContract;
  readonly credentials: Readonly<Record<string, unknown>>;
  readonly modelName: string;
  readonly modelConfig: Readonly<Record<string, unknown>>;
  readonly request: AIExecutionRequestContract;
  readonly outputSpec?: StructuredOutputSpecContract;
}

export interface IAIProtocolEngineContract {
  readonly protocolFamily: AIProtocolFamilyContract;
  executeText(params: AIProtocolExecuteParamsContract): Promise<AIExecutionResultContract<string>>;
  executeStructured<T = unknown>(
    params: AIProtocolExecuteParamsContract & { readonly outputSpec: StructuredOutputSpecContract<T> }
  ): Promise<AIExecutionResultContract<T>>;
  streamChat(params: AIProtocolExecuteParamsContract): AsyncIterable<AIStreamDeltaContract>;
  checkHealth(params: {
    readonly provider: AIProviderBlueprintContract;
    readonly credentials: Readonly<Record<string, unknown>>;
    readonly modelName?: string;
    readonly timeoutMs: number;
  }): Promise<AIHealthCheckResultContract>;
  discoverModels?(params: {
    readonly provider: AIProviderBlueprintContract;
    readonly credentials: Readonly<Record<string, unknown>>;
    readonly timeoutMs: number;
  }): Promise<readonly AIModelCatalogEntryContract[]>;
}

export interface IAIProviderRepositoryContract {
  listAll(options?: { readonly activeOnly?: boolean }): Promise<readonly AIProviderBlueprintContract[]>;
  findById(id: string): Promise<AIProviderBlueprintContract | null>;
  findByKey(providerKey: string): Promise<AIProviderBlueprintContract | null>;
  upsert(input: Omit<AIProviderBlueprintContract, 'id'> & { readonly id?: string }): Promise<AIProviderBlueprintContract>;
  setActive(id: string, isActive: boolean): Promise<void>;
  deleteCustomProvider(id: string): Promise<void>;
}
