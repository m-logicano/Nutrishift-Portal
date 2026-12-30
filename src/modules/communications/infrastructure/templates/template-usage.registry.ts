import type { ITemplateUsageProvider } from '../../domain/contracts/template-usage.port';
import type {
  MessageTemplateDTO,
  TemplateUsageReferenceDTO,
} from '../../domain/templates/message-template.types';

/**
 * Self-registering DIP registry for cross-module template usage discovery.
 * Populated at bootstrap in `src/lib/bootstrap/register-template-usage-providers.ts`.
 */
export class TemplateUsageRegistry {
  private readonly providers = new Map<string, ITemplateUsageProvider>();

  register(provider: ITemplateUsageProvider): void {
    this.providers.set(provider.providerId, provider);
  }

  has(providerId: string): boolean {
    return this.providers.has(providerId);
  }

  listProviders(): ITemplateUsageProvider[] {
    return Array.from(this.providers.values());
  }

  async collectUsages(
    tenantId: string,
    template: Pick<MessageTemplateDTO, 'id' | 'slug' | 'templateKey'>
  ): Promise<TemplateUsageReferenceDTO[]> {
    const results = await Promise.all(
      Array.from(this.providers.values()).map(async (provider) => {
        try {
          return await provider.findUsages(tenantId, template);
        } catch (err) {
          console.error(
            `[TemplateUsageRegistry] Provider "${provider.providerId}" failed for template "${template.id}":`,
            err instanceof Error ? err.message : String(err)
          );
          return [];
        }
      })
    );
    return results.flat();
  }

  clear(): void {
    this.providers.clear();
  }
}

export const templateUsageRegistry = new TemplateUsageRegistry();
