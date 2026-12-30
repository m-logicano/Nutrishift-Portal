import type {
  MessageTemplateDTO,
  TemplateUsageReferenceDTO,
} from '../templates/message-template.types';

/**
 * Inverted DIP Port allowing external modules (Workflows, Resources, Assessments)
 * to report where a message template is referenced WITHOUT `src/modules/communications`
 * importing any external domain module (preserving `.dependency-cruiser.cjs` isolation).
 */
export interface ITemplateUsageProvider {
  readonly providerId: string;
  findUsages(
    tenantId: string,
    template: Pick<MessageTemplateDTO, 'id' | 'slug' | 'templateKey'>
  ): Promise<TemplateUsageReferenceDTO[]>;
}
