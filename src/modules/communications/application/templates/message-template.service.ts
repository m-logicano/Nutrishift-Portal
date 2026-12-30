import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import { isRedisAvailable, redis } from '@/lib/redis/client';
import type {
  IMessageTemplatePort,
  PreviewDraftInput,
  RenderByIdOrSlugInput,
  RenderByKeyInput,
} from '../../domain/contracts/message-template.port';
import { channelFormatterRegistry } from '../../domain/templates/channel-formatters';
import {
  TemplateNotFoundError,
  type MessageTemplateDTO,
  type RenderedMessageDTO,
  type TemplateListFilter,
} from '../../domain/templates/message-template.types';
import { getSystemTemplateContract } from '../../domain/templates/system-template-contracts';
import { validateRuntimeVariables } from '../../domain/templates/template-validator';
import {
  messageTemplateRepo,
  type MessageTemplateRepository,
} from '../../infrastructure/templates/message-template.repo';

function buildCacheKey(tenantId: string, kind: 'key' | 'id' | 'slug', value: string): string {
  return `${MESSAGE_TEMPLATES_CONFIG.cache.prefix}:${tenantId}:${kind}:${value}`;
}

function resolveRedactedKeys(template: Pick<MessageTemplateDTO, 'templateKey'>): Set<string> {
  const contract = getSystemTemplateContract(template.templateKey);
  const redacted = new Set<string>();
  if (contract) {
    for (const v of contract.variables) {
      if (v.redactInAudit) {
        redacted.add(v.key);
      }
    }
  }
  return redacted;
}

/**
 * Canonical Message Template Read & Render Service.
 * - Uses shared Redis cache (Web App + BullMQ Worker coherence) with fail-open to MariaDB.
 * - Fails loudly when a template is missing or required runtime variables are empty.
 * - Formats per channel via `channelFormatterRegistry` and computes masked `auditBody`.
 */
export class MessageTemplateService implements IMessageTemplatePort {
  constructor(private readonly repo: MessageTemplateRepository = messageTemplateRepo) {}

  private async readCache(cacheKey: string): Promise<MessageTemplateDTO | null> {
    if (!isRedisAvailable()) return null;
    try {
      const raw = await redis.get(cacheKey);
      if (!raw) return null;
      return JSON.parse(raw) as MessageTemplateDTO;
    } catch (err) {
      console.warn(
        `[MessageTemplateService] Redis read failed for "${cacheKey}" (falling back to DB):`,
        err instanceof Error ? err.message : String(err)
      );
      return null;
    }
  }

  private async writeCache(template: MessageTemplateDTO): Promise<void> {
    if (!isRedisAvailable()) return;
    const ttl = MESSAGE_TEMPLATES_CONFIG.cache.ttlSeconds;
    const serialized = JSON.stringify(template);
    try {
      const ops: Promise<unknown>[] = [
        redis.setex(buildCacheKey(template.tenantId, 'id', template.id), ttl, serialized),
        redis.setex(buildCacheKey(template.tenantId, 'slug', template.slug), ttl, serialized),
      ];
      if (template.templateKey) {
        ops.push(
          redis.setex(buildCacheKey(template.tenantId, 'key', template.templateKey), ttl, serialized)
        );
      }
      await Promise.all(ops);
    } catch (err) {
      console.warn(
        `[MessageTemplateService] Redis write failed for template "${template.id}":`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  async invalidateCache(
    tenantId: string,
    template: Pick<MessageTemplateDTO, 'id' | 'slug' | 'templateKey'>,
    previous?: Pick<MessageTemplateDTO, 'slug' | 'templateKey'> | null
  ): Promise<void> {
    if (!isRedisAvailable()) return;
    const keys = new Set<string>([
      buildCacheKey(tenantId, 'id', template.id),
      buildCacheKey(tenantId, 'slug', template.slug),
    ]);
    if (template.templateKey) {
      keys.add(buildCacheKey(tenantId, 'key', template.templateKey));
    }
    if (previous?.slug) {
      keys.add(buildCacheKey(tenantId, 'slug', previous.slug));
    }
    if (previous?.templateKey) {
      keys.add(buildCacheKey(tenantId, 'key', previous.templateKey));
    }
    try {
      await redis.del(...Array.from(keys));
    } catch (err) {
      console.warn(
        `[MessageTemplateService] Redis invalidation failed for template "${template.id}":`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  async findByKey(tenantId: string, key: string): Promise<MessageTemplateDTO | null> {
    const cacheKey = buildCacheKey(tenantId, 'key', key);
    const cached = await this.readCache(cacheKey);
    if (cached) return cached;
    const found = await this.repo.findByKey(tenantId, key);
    if (found) await this.writeCache(found);
    return found;
  }

  async findByIdOrSlug(tenantId: string, idOrSlug: string): Promise<MessageTemplateDTO | null> {
    const byIdCache = await this.readCache(buildCacheKey(tenantId, 'id', idOrSlug));
    if (byIdCache) return byIdCache;
    const bySlugCache = await this.readCache(buildCacheKey(tenantId, 'slug', idOrSlug));
    if (bySlugCache) return bySlugCache;

    const found = await this.repo.findByIdOrSlugOrKey(tenantId, idOrSlug);
    if (found) await this.writeCache(found);
    return found;
  }

  async listTemplates(
    tenantId: string,
    filter?: TemplateListFilter
  ): Promise<MessageTemplateDTO[]> {
    return this.repo.list(tenantId, filter);
  }

  private renderTemplateAggregate(
    template: MessageTemplateDTO,
    input: {
      readonly channel: RenderByKeyInput['channel'];
      readonly locale: RenderByKeyInput['locale'];
      readonly variables: Readonly<Record<string, unknown>>;
    }
  ): RenderedMessageDTO {
    const contract = getSystemTemplateContract(template.templateKey);
    const requiredKeys = contract
      ? contract.variables.filter((v) => v.required).map((v) => v.key)
      : template.requiredVariables;

    validateRuntimeVariables(
      template.templateKey ?? template.slug,
      requiredKeys,
      input.variables
    );

    const activeOverride =
      template.channelOverrides.find((o) => o.channel === input.channel && o.isActive) ?? null;

    const formatter = channelFormatterRegistry.get(input.channel);
    const formatted = formatter.format({
      template,
      override: activeOverride,
      locale: input.locale,
      variables: input.variables,
      redactedKeys: resolveRedactedKeys(template),
    });

    return {
      sourceTemplateId: template.id,
      sourceTemplateKey: template.templateKey ?? null,
      sourceTemplateSlug: template.slug,
      sourceTemplateVersion: template.version,
      channel: input.channel,
      locale: input.locale,
      usedOverride: Boolean(activeOverride),
      subject: formatted.subject,
      body: formatted.body,
      auditBody: formatted.auditBody,
      plainTextBody: formatted.plainTextBody,
      htmlBody: formatted.htmlBody,
      metaHsm: formatted.metaHsm ?? null,
      smsMetrics: formatted.smsMetrics,
    };
  }

  async renderByKey(input: RenderByKeyInput): Promise<RenderedMessageDTO> {
    const template = await this.findByKey(input.tenantId, input.templateKey);
    if (!template || !template.isActive) {
      throw new TemplateNotFoundError(input.templateKey, input.tenantId);
    }
    return this.renderTemplateAggregate(template, input);
  }

  async renderByIdOrSlug(input: RenderByIdOrSlugInput): Promise<RenderedMessageDTO> {
    const template = await this.findByIdOrSlug(input.tenantId, input.idOrSlug);
    if (!template || !template.isActive) {
      throw new TemplateNotFoundError(input.idOrSlug, input.tenantId);
    }
    if (input.requiredDirection && template.direction !== input.requiredDirection) {
      throw new Error(
        `[MessageTemplateService] Template "${input.idOrSlug}" is not permitted for direction "${input.requiredDirection}".`
      );
    }
    return this.renderTemplateAggregate(template, input);
  }

  /**
   * Renders an unsaved Studio draft for live preview (never writes to DB/cache).
   */
  previewDraft(input: PreviewDraftInput): RenderedMessageDTO {
    const activeOverride =
      input.draft.channelOverrides.find((o) => o.channel === input.channel && o.isActive) ?? null;
    const formatter = channelFormatterRegistry.get(input.channel);
    const formatted = formatter.format({
      template: {
        subjectAr: input.draft.subjectAr ?? null,
        subjectEn: input.draft.subjectEn ?? null,
        bodyAr: input.draft.bodyAr,
        bodyEn: input.draft.bodyEn,
        metaTemplateName: input.draft.metaTemplateName ?? null,
        metaLanguageMap: input.draft.metaLanguageMap ?? null,
        metaVariableOrder: input.draft.metaVariableOrder ?? null,
      },
      override: activeOverride,
      locale: input.locale,
      variables: input.variables,
      redactedKeys: new Set<string>(),
    });

    return {
      sourceTemplateId: input.draft.id ?? 'draft_preview',
      sourceTemplateKey: input.draft.templateKey ?? null,
      sourceTemplateSlug: input.draft.slug,
      sourceTemplateVersion: input.draft.version ?? 0,
      channel: input.channel,
      locale: input.locale,
      usedOverride: Boolean(activeOverride),
      subject: formatted.subject,
      body: formatted.body,
      auditBody: formatted.auditBody,
      plainTextBody: formatted.plainTextBody,
      htmlBody: formatted.htmlBody,
      metaHsm: formatted.metaHsm ?? null,
      smsMetrics: formatted.smsMetrics,
    };
  }
}

export const messageTemplateService = new MessageTemplateService();
