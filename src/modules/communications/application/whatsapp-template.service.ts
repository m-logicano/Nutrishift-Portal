import type { MetaWhatsAppConfig } from '../domain/provider-account.types';
import {
  type WhatsAppHsmTemplate,
  MetaTemplateApiResponseSchema,
  extractTemplateVariableKeys,
  WhatsAppHsmTemplateSchema,
  WhatsAppTemplateCategorySchema,
  WhatsAppTemplateStatusSchema,
} from '../domain/whatsapp-template.types';
import { COMMUNICATION_CONFIG } from '@/config/communications';
import { redis } from '@/lib/redis/client';

export class WhatsAppTemplateService {
  private cacheTtlSeconds = 3600; // 1 hour

  private buildCacheKey(wabaId: string): string {
    return `${COMMUNICATION_CONFIG.redisKeyPrefixes.templateCatalog}:${wabaId}`;
  }

  /**
   * Retrieves approved WhatsApp templates, serving from Redis cache when warm.
   */
  async getApprovedTemplates(
    config: MetaWhatsAppConfig,
    options: { forceRefresh?: boolean } = {}
  ): Promise<WhatsAppHsmTemplate[]> {
    const cacheKey = this.buildCacheKey(config.wabaId);

    if (!options.forceRefresh) {
      const cached = await this.readFromCache(cacheKey);
      if (cached) return cached;
    }

    const fetchedTemplates = await this.fetchFromMetaGraphApi(config);
    const approved = fetchedTemplates.filter((t) => t.status === 'APPROVED');

    await this.writeToCache(cacheKey, approved);
    return approved;
  }

  /**
   * Invalidates cached template catalog for a specific WhatsApp Business Account.
   */
  async invalidateCache(wabaId: string): Promise<void> {
    const cacheKey = this.buildCacheKey(wabaId);
    try {
      await redis.del(cacheKey);
    } catch (err) {
      console.error(`[WhatsAppTemplateService] Failed to invalidate cache:`, (err as Error).message);
    }
  }

  private async readFromCache(cacheKey: string): Promise<WhatsAppHsmTemplate[] | null> {
    try {
      const cachedData = await redis.get(cacheKey);
      if (cachedData) {
        return JSON.parse(cachedData) as WhatsAppHsmTemplate[];
      }
    } catch (err) {
      console.warn(`[WhatsAppTemplateService] Redis cache read failed:`, (err as Error).message);
    }
    return null;
  }

  private async writeToCache(cacheKey: string, templates: WhatsAppHsmTemplate[]): Promise<void> {
    try {
      await redis.setex(cacheKey, this.cacheTtlSeconds, JSON.stringify(templates));
    } catch (err) {
      console.warn(`[WhatsAppTemplateService] Redis cache write failed:`, (err as Error).message);
    }
  }

  /**
   * Directly queries Meta Graph API for message templates.
   */
  private async fetchFromMetaGraphApi(config: MetaWhatsAppConfig): Promise<WhatsAppHsmTemplate[]> {
    const version = config.apiVersion || 'v21.0';
    const endpoint = `https://graph.facebook.com/${version}/${config.wabaId}/message_templates?fields=name,status,category,language,components&limit=100`;

    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(
        `Meta WhatsApp Template Fetch Failed (HTTP ${res.status}): ${errorText}`
      );
    }

    const rawJson: unknown = await res.json();
    const parsed = MetaTemplateApiResponseSchema.parse(rawJson);

    return parsed.data.map((item) => {
      const bodyComponent = item.components?.find((c) => c.type === 'BODY');
      const bodyText = bodyComponent?.text || '';
      const extractedVariables = extractTemplateVariableKeys(bodyText);

      return WhatsAppHsmTemplateSchema.parse({
        id: item.id,
        name: item.name,
        status: WhatsAppTemplateStatusSchema.catch('PENDING').parse(item.status),
        category: WhatsAppTemplateCategorySchema.catch('UTILITY').parse(item.category),
        language: item.language,
        components: item.components || [],
        bodyText,
        extractedVariables,
      });
    });
  }
}

export const whatsAppTemplateService = new WhatsAppTemplateService();
