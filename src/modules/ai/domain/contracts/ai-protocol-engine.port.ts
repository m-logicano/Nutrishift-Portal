import type { AIProtocolFamily } from '@/config/ai';
import type { AIModelCatalogEntry, AIProviderBlueprint } from '../ai-provider.types';
import type {
  AIExecutionRequest,
  AIExecutionResult,
  AIHealthCheckResult,
  AIStreamDelta,
  StructuredOutputSpec,
} from '../ai-execution.types';

export interface AIProtocolExecuteParams {
  readonly provider: AIProviderBlueprint;
  readonly credentials: Readonly<Record<string, unknown>>;
  readonly modelName: string;
  readonly modelConfig: Readonly<Record<string, unknown>>;
  readonly request: AIExecutionRequest;
  readonly timeoutMs: number;
  readonly outputSpec?: StructuredOutputSpec;
}

export interface IAIProtocolEngine {
  readonly protocolFamily: AIProtocolFamily;
  executeText(params: AIProtocolExecuteParams): Promise<AIExecutionResult<string>>;
  executeStructured<T = unknown>(
    params: AIProtocolExecuteParams & { readonly outputSpec: StructuredOutputSpec<T> }
  ): Promise<AIExecutionResult<T>>;
  streamChat(params: AIProtocolExecuteParams): AsyncIterable<AIStreamDelta>;
  checkHealth(params: {
    readonly provider: AIProviderBlueprint;
    readonly credentials: Readonly<Record<string, unknown>>;
    readonly modelName?: string;
    readonly timeoutMs: number;
  }): Promise<AIHealthCheckResult>;
  discoverModels?(params: {
    readonly provider: AIProviderBlueprint;
    readonly credentials: Readonly<Record<string, unknown>>;
    readonly timeoutMs: number;
  }): Promise<readonly AIModelCatalogEntry[]>;
}
