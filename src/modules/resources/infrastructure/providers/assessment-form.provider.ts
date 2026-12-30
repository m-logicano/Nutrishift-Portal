import {
  RESOURCE_DEFAULT_CATEGORIES,
  type ResourceProviderKey,
} from '@/config/resources';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';
import { resolveAppointmentModality } from '@/modules/assessments/application/resolve-appointment-modality';
import { resolveAppointmentAssessmentPrefill } from '@/modules/assessments/application/resolve-appointment-prefill';
import type {
  AssessmentFormDefinition,
  AssessmentModality,
  AssessmentPrefillVitals,
} from '@/modules/assessments/domain/assessment.types';
import {
  AssessmentPrerequisitesBlockedError,
  evaluateFormPrerequisites,
} from '@/modules/assessments/domain/evaluate-prerequisites';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { resolvePatientSalutationForPatient } from '@/modules/occupations/application/salutation.service';
import type {
  IResourceProviderPort,
  ResourceCatalogQuery,
} from '../../domain/contracts/resource-provider.port';
import { ResourceNotFoundError } from '../../domain/resource.errors';
import type {
  ResolvedResourcePayload,
  ResourceResolutionContext,
  UnifiedResourceCatalogItem,
} from '../../domain/resource.types';

function mapFormToCatalogItem(form: AssessmentFormDefinition): UnifiedResourceCatalogItem {
  return {
    ref: { providerKey: 'assessment_form', resourceId: form.formId },
    categorySlug: RESOURCE_DEFAULT_CATEGORIES.assessments,
    categoryLabelAr: 'التقييمات والنماذج الطبية',
    categoryLabelEn: 'Clinical Assessments & Forms',
    titleAr: form.titleAr,
    titleEn: form.titleEn,
    descriptionAr: form.descriptionAr ?? null,
    descriptionEn: form.descriptionEn ?? null,
    tags: [form.formKind, form.platform],
    deliveryMode: 'inline_link',
    supportsVariants: false,
    supportsEntitlementGrant: false,
    defaultTemplateId: null,
    isActive: form.isActive,
    sourceBadge: form.platform,
    resourceKind: 'assessment',
  };
}

export class AssessmentFormProvider implements IResourceProviderPort {
  readonly providerKey: ResourceProviderKey = 'assessment_form';
  readonly labelAr = 'التقييمات الطبية (Assessment Forms)';
  readonly labelEn = 'Clinical Assessment Forms';

  async listCatalogItems(query: ResourceCatalogQuery): Promise<UnifiedResourceCatalogItem[]> {
    if (query.categorySlug && query.categorySlug !== RESOURCE_DEFAULT_CATEGORIES.assessments) {
      return [];
    }
    const forms = await assessmentFormCatalogRepository.listAll({
      activeOnly: query.activeOnly,
    });

    return forms.map(mapFormToCatalogItem).filter((item) => {
      if (query.tag && !item.tags.some((t) => t.toLowerCase() === query.tag!.toLowerCase())) {
        return false;
      }
      if (!query.search) return true;
      const needle = query.search.trim().toLowerCase();
      return (
        item.titleAr.toLowerCase().includes(needle) ||
        item.titleEn.toLowerCase().includes(needle) ||
        item.ref.resourceId.toLowerCase().includes(needle) ||
        (item.descriptionAr?.toLowerCase().includes(needle) ?? false) ||
        (item.descriptionEn?.toLowerCase().includes(needle) ?? false)
      );
    });
  }

  async getCatalogItem(
    _tenantId: string,
    resourceId: string
  ): Promise<UnifiedResourceCatalogItem | null> {
    const form = await assessmentFormCatalogRepository.findByFormId(resourceId);
    return form ? mapFormToCatalogItem(form) : null;
  }

  async resolveForPatient(
    resourceId: string,
    context: ResourceResolutionContext
  ): Promise<ResolvedResourcePayload> {
    const form = await assessmentFormCatalogRepository.findByFormId(resourceId);
    if (!form) {
      throw new ResourceNotFoundError(this.providerKey, resourceId);
    }

    let modality: AssessmentModality = 'unassigned';
    let vitals: AssessmentPrefillVitals | null = null;
    let resolvedEmail = context.patientEmail ?? null;
    let resolvedOccupation: string | null = null;

    if (context.appointmentId) {
      const [resolvedModality, prefill] = await Promise.all([
        resolveAppointmentModality(context.appointmentId),
        resolveAppointmentAssessmentPrefill({
          appointmentId: context.appointmentId,
          patientId: context.patientId,
        }),
      ]);
      modality = resolvedModality;
      vitals = prefill.vitals;
      resolvedEmail = resolvedEmail || prefill.patientEmail;
      resolvedOccupation = prefill.occupation ?? null;

      const prereqEval = evaluateFormPrerequisites({
        formSchema: form.formSchema,
        modality,
        prefill: {
          patientCode: context.patientId,
          appointmentId: context.appointmentId,
          patientPhone: context.patientPhone,
          patientName: context.patientName,
          patientEmail: resolvedEmail,
          vitals,
        },
      });
      if (!prereqEval.satisfied && prereqEval.blockDispatch) {
        throw new AssessmentPrerequisitesBlockedError(form.formId, modality, prereqEval.missingKeys);
      }
    }

    const url = buildPersonalizedAssessmentUrl({
      appointmentId: context.appointmentId ?? '',
      patientId: context.patientId,
      patientName: context.patientName,
      patientPhone: context.patientPhone ?? undefined,
      patientEmail: resolvedEmail,
      vitals,
      modality,
      formId: form.formId,
      baseFormUrl: form.baseUrl,
      urlParamsMapping: form.urlParams,
      formSchema: form.formSchema,
    });

    const locale: 'ar' | 'en' = context.locale === 'en' ? 'en' : 'ar';
    const title = locale === 'en' ? form.titleEn : form.titleAr;
    const salutation = await resolvePatientSalutationForPatient({
      patientName: context.patientName,
      occupation: resolvedOccupation,
      gender: vitals?.gender,
      locale,
    });
    const rendered = form.defaultTemplateId
      ? await messageTemplateService.renderByIdOrSlug({
          tenantId: context.tenantId,
          idOrSlug: form.defaultTemplateId,
          channel: 'whatsapp',
          locale,
          variables: {
            salutation,
            patientName: context.patientName,
            formTitle: title,
            assessmentUrl: url,
          },
        })
      : await messageTemplateService.renderByKey({
          tenantId: context.tenantId,
          templateKey: 'assessments.invitation',
          channel: 'whatsapp',
          locale,
          variables: {
            salutation,
            patientName: context.patientName,
            formTitle: title,
            assessmentUrl: url,
          },
        });
    const suggestedMessage = rendered.body;

    return {
      ref: { providerKey: this.providerKey, resourceId: form.formId },
      title,
      url,
      directDownloadUrl: null,
      suggestedSubject: title,
      suggestedMessage,
      matchedVariantKey: null,
      variantMatched: false,
      deliveryMode: 'inline_link',
      entitlementAvailable: false,
      attachmentFilename: null,
      metadata: {
        formId: form.formId,
        formKind: form.formKind,
        platform: form.platform,
      },
    };
  }
}

export const assessmentFormProvider = new AssessmentFormProvider();
