import type { AIProtocolFamily } from '@/config/ai';
import { ProviderConfigError } from '../../domain/ai.errors';
import type { IAIProtocolEngine } from '../../domain/contracts/ai-protocol-engine.port';
import { AnthropicMessagesProtocolEngine } from './anthropic-messages.protocol';
import { CustomHttpProtocolEngine } from './custom-http.protocol';
import { GoogleGeminiProtocolEngine } from './google-gemini.protocol';
import { OpenAICompatibleProtocolEngine } from './openai-compatible.protocol';

export class AIProtocolRegistry {
  private readonly engines = new Map<AIProtocolFamily, IAIProtocolEngine>();

  constructor(initialEngines: readonly IAIProtocolEngine[] = []) {
    for (const engine of initialEngines) {
      this.register(engine);
    }
  }

  register(engine: IAIProtocolEngine): void {
    this.engines.set(engine.protocolFamily, engine);
  }

  has(protocolFamily: AIProtocolFamily): boolean {
    return this.engines.has(protocolFamily);
  }

  get(protocolFamily: AIProtocolFamily): IAIProtocolEngine {
    const engine = this.engines.get(protocolFamily);
    if (!engine) {
      throw new ProviderConfigError(`Unsupported AI protocol family: "${protocolFamily}".`);
    }
    return engine;
  }

  list(): readonly AIProtocolFamily[] {
    return Array.from(this.engines.keys());
  }
}

export function createDefaultAIProtocolRegistry(): AIProtocolRegistry {
  return new AIProtocolRegistry([
    new GoogleGeminiProtocolEngine(),
    new OpenAICompatibleProtocolEngine(),
    new AnthropicMessagesProtocolEngine(),
    new CustomHttpProtocolEngine(),
  ]);
}

export const aiProtocolRegistry = createDefaultAIProtocolRegistry();
