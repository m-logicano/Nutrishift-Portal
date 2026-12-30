import type { SystemTemplateKey } from '@/config/message-templates';
import type { PatientCommunicationChannel } from '@/config/resources';
import type {
  MessageTemplateDTO,
  RenderedMessageDTO,
  TemplateActorContext,
  TemplateListFilter,
  TemplateLocale,
  TemplateRevisionDTO,
  TemplateUsageSummaryDTO,
  UpsertMessageTemplateInput,
} from '../templates/message-template.types';

export interface RenderByKeyInput {
  readonly tenantId: string;
  readonly templateKey: SystemTemplateKey;
  readonly channel: PatientCommunicationChannel;
  readonly locale: TemplateLocale;
  readonly variables: Readonly<Record<string, unknown>>;
}

export interface RenderByIdOrSlugInput {
  readonly tenantId: string;
  readonly idOrSlug: string;
  readonly channel: PatientCommunicationChannel;
  readonly locale: TemplateLocale;
  readonly variables: Readonly<Record<string, unknown>>;
  /** Optional guard restricting which template direction may be rendered (e.g. portal public route). */
  readonly requiredDirection?: MessageTemplateDTO['direction'];
}

export interface PreviewDraftInput {
  readonly draft: UpsertMessageTemplateInput & {
    readonly isSystem?: boolean;
    readonly version?: number;
  };
  readonly channel: PatientCommunicationChannel;
  readonly locale: TemplateLocale;
  readonly variables: Readonly<Record<string, unknown>>;
}

/**
 * Public read & render Port for the Unified Message Templates Platform.
 * Consuming modules (Auth, Notifications, Assessments, Billing, Resources, Workflows, Campaigns)
 * depend ONLY on this interface — never on the repository implementation.
 */
export interface IMessageTemplatePort {
  renderByKey(input: RenderByKeyInput): Promise<RenderedMessageDTO>;
  renderByIdOrSlug(input: RenderByIdOrSlugInput): Promise<RenderedMessageDTO>;
  findByKey(tenantId: string, key: SystemTemplateKey | string): Promise<MessageTemplateDTO | null>;
  findByIdOrSlug(tenantId: string, idOrSlug: string): Promise<MessageTemplateDTO | null>;
  listTemplates(tenantId: string, filter?: TemplateListFilter): Promise<MessageTemplateDTO[]>;
}

/**
 * Governance & Studio administration Port for managing templates, revisions, and usage checks.
 */
export interface IMessageTemplateAdminPort {
  saveTemplate(
    tenantId: string,
    rawInput: unknown,
    actor: TemplateActorContext
  ): Promise<MessageTemplateDTO>;
  listRevisions(tenantId: string, templateId: string): Promise<TemplateRevisionDTO[]>;
  restoreRevision(
    tenantId: string,
    templateId: string,
    targetVersion: number,
    actor: TemplateActorContext,
    changeReason?: string | null
  ): Promise<MessageTemplateDTO>;
  resetSystemTemplateToDefault(
    tenantId: string,
    templateId: string,
    actor: TemplateActorContext
  ): Promise<MessageTemplateDTO>;
  archiveCustomTemplate(
    tenantId: string,
    templateId: string,
    actor: TemplateActorContext,
    options?: { readonly force?: boolean }
  ): Promise<MessageTemplateDTO>;
  duplicateTemplate(
    tenantId: string,
    sourceTemplateId: string,
    newSlug: string,
    actor: TemplateActorContext
  ): Promise<MessageTemplateDTO>;
  getUsageSummary(tenantId: string, templateId: string): Promise<TemplateUsageSummaryDTO>;
}
