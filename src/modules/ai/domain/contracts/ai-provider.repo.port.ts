import type { AIProviderBlueprint, UpsertAIProviderInput } from '../ai-provider.types';

export interface IAIProviderRepository {
  listAll(options?: { readonly activeOnly?: boolean }): Promise<readonly AIProviderBlueprint[]>;
  findById(id: string): Promise<AIProviderBlueprint | null>;
  findByKey(providerKey: string): Promise<AIProviderBlueprint | null>;
  upsert(input: UpsertAIProviderInput): Promise<AIProviderBlueprint>;
  setActive(id: string, isActive: boolean): Promise<void>;
  deleteCustomProvider(id: string): Promise<void>;
}
