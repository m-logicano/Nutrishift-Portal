import type { PrefillSourceKey } from '@/config/assessments';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { CommunicationService } from '@/modules/communications/application/communication.service';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { resolveRecipientLocale } from '@/modules/communications/application/templates/recipient-locale.resolver';
import type { ICommunicationService } from '@/modules/communications/domain/contracts/communication-service';
import type { IMessageTemplatePort } from '@/modules/communications/domain/contracts/message-template.port';
import {
  resolvePatientSalutationForPatient,
  type ResolvePatientSalutationInput,
} from '@/modules/occupations/application/salutation.service';
import type {
  AssessmentDispatchPayload,
  AssessmentModality,
  AssessmentPrefillVitals,
  ChannelDeliveryOutcome,
  DispatchChannel,
  DispatchStatus,
  InternalFormSchemaDefinition,
  UrlParamsMapping,
} from '../domain/assessment.types';
import { evaluateFormPrerequisites } from '../domain/evaluate-prerequisites';
import type {
  IAssessmentDispatchRepository,
  IAssessmentFormCatalogRepository,
} from './ports/assessment.ports';
import { assessmentDispatchRepository } from '../infrastructure/repositories/assessment-dispatch.repo';
import { assessmentFormCatalogRepository } from '../infrastructure/repositories/assessment-form-catalog.repo';
import { resolveAppointmentModality } from './resolve-appointment-modality';
import {
  resolveAppointmentAssessmentPrefill,
  type ResolvedAppointmentPrefill,
} from './resolve-appointment-prefill';

export interface GeneratedAssessmentUrl {
  appointmentId: string;
  patientId: string;
  targetUrl: string;
  dispatchStatus: DispatchStatus;
  missingPrerequisites?: PrefillSourceKey[];
  channelResults: Record<string, boolean>;
  channelOutcomes: {
    whatsapp?: ChannelDeliveryOutcome;
    email?: ChannelDeliveryOutcome;
  };
  providerMessageId: string | null;
  lastError: string | null;
  dispatchedAt: string;
}

export interface IAssessmentDispatcherService {
  generatePersonalizedAssessmentUrl(data: {
    appointmentId: string;
    patientId: string;
    patientName: string;
    patientPhone: string;
    patientEmail?: string | null;
    vitals?: AssessmentPrefillVitals | null;
    modality?: AssessmentModality | null;
    formId?: string;
    baseFormUrl?: string;
    urlParamsMapping?: Partial<UrlParamsMapping>;
    formSchema?: InternalFormSchemaDefinition | null;
  }): string;

  dispatchAssessmentInvitation(
    payload: AssessmentDispatchPayload
  ): Promise<GeneratedAssessmentUrl>;
}

interface DispatcherDeps {
  communicationService?: ICommunicationService;
  templatePort?: Pick<IMessageTemplatePort, 'renderByKey' | 'renderByIdOrSlug'>;
  dispatchRepo?: IAssessmentDispatchRepository;
  catalogRepo?: Pick<IAssessmentFormCatalogRepository, 'findByFormId'>;
  resolveModality?: (appointmentId?: string | null) => Promise<AssessmentModality>;
  resolvePrefill?: (input: {
    appointmentId?: string | null;
    patientId?: string | null;
  }) => Promise<ResolvedAppointmentPrefill>;
  resolveSalutation?: (input: ResolvePatientSalutationInput) => Promise<string>;
}

function isSyntheticEmail(email: string | null | undefined): boolean {
  if (!email) {
    return false;
  }
  return email.trim().toLowerCase().endsWith(ASSESSMENT_CONFIG.syntheticEmailDomain);
}

function classifyProviderError(err: unknown): ChannelDeliveryOutcome {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  const isMissingProvider =
    lower.includes('no active provider') ||
    lower.includes('provider not configured') ||
    lower.includes('no configured provider');
  return {
    status: isMissingProvider ? 'skipped_no_provider' : 'failed',
    error: message,
  };
}

function resolveAggregateStatus(
  outcomes: GeneratedAssessmentUrl['channelOutcomes']
): DispatchStatus {
  const entries = [outcomes.whatsapp, outcomes.email].filter(
    (entry): entry is ChannelDeliveryOutcome => Boolean(entry)
  );
  const sentCount = entries.filter((entry) => entry.status === 'sent').length;
  const queuedCount = entries.filter((entry) => entry.status === 'queued').length;
  const failedCount = entries.filter((entry) => entry.status === 'failed').length;

  if (sentCount > 0 && failedCount === 0) {
    return 'sent';
  }
  if (sentCount > 0 && failedCount > 0) {
    return 'partial';
  }
  if (failedCount > 0 && queuedCount === 0) {
    return 'failed';
  }
  if (queuedCount > 0) {
    return 'pending';
  }
  return 'skipped_no_provider';
}

export class AssessmentDispatcherService implements IAssessmentDispatcherService {
  private readonly baseFormUrl?: string;
  private readonly deps: DispatcherDeps;

  constructor(
    baseFormUrl?: string,
    deps: DispatcherDeps = {}
  ) {
    this.baseFormUrl = baseFormUrl;
    this.deps = deps;
  }

  private getCommunicationService(): ICommunicationService {
    return this.deps.communicationService ?? new CommunicationService();
  }

  private getTemplatePort(): Pick<IMessageTemplatePort, 'renderByKey' | 'renderByIdOrSlug'> {
    return this.deps.templatePort ?? messageTemplateService;
  }

  private getDispatchRepository(): IAssessmentDispatchRepository {
    return this.deps.dispatchRepo ?? assessmentDispatchRepository;
  }

  generatePersonalizedAssessmentUrl(data: {
    appointmentId: string;
    patientId: string;
    patientName: string;
    patientPhone: string;
    patientEmail?: string | null;
    vitals?: AssessmentPrefillVitals | null;
    modality?: AssessmentModality | null;
    formId?: string;
    baseFormUrl?: string;
    urlParamsMapping?: Partial<UrlParamsMapping>;
    formSchema?: InternalFormSchemaDefinition | null;
  }): string {
    return buildPersonalizedAssessmentUrl({
      ...data,
      baseFormUrl: data.baseFormUrl || this.baseFormUrl,
    });
  }

  private async sendWhatsAppChannel(
    payload: AssessmentDispatchPayload,
    targetUrl: string,
    tenantId: string,
    context: {
      salutation: string;
      formTitle: string | null;
      defaultTemplateId: string | null;
      locale: 'ar' | 'en';
    }
  ): Promise<ChannelDeliveryOutcome> {
    const phone = payload.patientPhone.trim();
    if (!phone) {
      return { status: 'skipped_no_destination' };
    }

    try {
      const isSync = payload.dispatchMode === 'sync';
      const vars = {
        patientName: payload.patientName,
        salutation: context.salutation,
        formTitle:
          context.formTitle ||
          (context.locale === 'en' ? 'Clinical Assessment Form' : 'استمارة التقييم الإكلينيكي'),
        assessmentUrl: targetUrl,
      };
      const templatePort = this.getTemplatePort();
      const rendered = context.defaultTemplateId
        ? await templatePort.renderByIdOrSlug({
            tenantId,
            idOrSlug: context.defaultTemplateId,
            channel: 'whatsapp',
            locale: context.locale,
            variables: vars,
          })
        : await templatePort.renderByKey({
            tenantId,
            templateKey: 'assessments.invitation',
            channel: 'whatsapp',
            locale: context.locale,
            variables: vars,
          });

      const response = await this.getCommunicationService().sendMessage({
        tenantId,
        branchId: payload.branchId ?? null,
        sourceModule: ASSESSMENT_CONFIG.dispatch.sourceModule,
        correlationId: payload.appointmentId,
        metadata: { formId: payload.formId || ASSESSMENT_CONFIG.primaryFormId },
        recipientId: payload.patientId,
        channel: 'whatsapp',
        destination: phone,
        body: rendered.body,
        auditBody: rendered.auditBody,
        sourceTemplateId: rendered.sourceTemplateId,
        sourceTemplateKey: rendered.sourceTemplateKey,
        sourceTemplateVersion: rendered.sourceTemplateVersion,
        metaHsm: rendered.metaHsm ?? null,
        priority: isSync ? 1 : 5,
        dispatchMode: payload.dispatchMode ?? 'outbox',
        idempotencyKey: `assess:${payload.appointmentId}:${payload.formId || 'default'}:whatsapp:${payload.attemptKey ?? 'initial'}`,
      });
      console.info(
        `[AssessmentDispatcherService:whatsapp:response] appointmentId=${payload.appointmentId} formId=${payload.formId} status=${response.status} messageId=${response.messageId} providerType=${response.providerType}`
      );
      return {
        status: response.status === 'dispatched' ? 'sent' : 'queued',
        messageId: response.messageId,
        providerType: response.providerType,
      };
    } catch (err) {
      console.error(
        `[AssessmentDispatcherService:whatsapp:failed] appointmentId=${payload.appointmentId} formId=${payload.formId} phone="${phone}" error=${err instanceof Error ? err.message : String(err)}`,
        err
      );
      return classifyProviderError(err);
    }
  }

  private async sendEmailChannel(
    payload: AssessmentDispatchPayload,
    targetUrl: string,
    tenantId: string,
    context: {
      salutation: string;
      formTitle: string | null;
      defaultTemplateId: string | null;
      locale: 'ar' | 'en';
    }
  ): Promise<ChannelDeliveryOutcome> {
    const email = payload.patientEmail?.trim() ?? '';
    if (!email) {
      return { status: 'skipped_no_destination' };
    }
    if (isSyntheticEmail(email)) {
      return { status: 'skipped_synthetic_email' };
    }

    try {
      const vars = {
        patientName: payload.patientName,
        salutation: context.salutation,
        formTitle:
          context.formTitle ||
          (context.locale === 'en' ? 'Clinical Assessment Form' : 'استمارة التقييم الإكلينيكي'),
        assessmentUrl: targetUrl,
      };
      const templatePort = this.getTemplatePort();
      const rendered = context.defaultTemplateId
        ? await templatePort.renderByIdOrSlug({
            tenantId,
            idOrSlug: context.defaultTemplateId,
            channel: 'email',
            locale: context.locale,
            variables: vars,
          })
        : await templatePort.renderByKey({
            tenantId,
            templateKey: 'assessments.invitation',
            channel: 'email',
            locale: context.locale,
            variables: vars,
          });

      const isSync = payload.dispatchMode === 'sync';
      const response = await this.getCommunicationService().sendMessage({
        tenantId,
        branchId: payload.branchId ?? null,
        sourceModule: ASSESSMENT_CONFIG.dispatch.sourceModule,
        correlationId: payload.appointmentId,
        metadata: { formId: payload.formId || ASSESSMENT_CONFIG.primaryFormId },
        recipientId: payload.patientId,
        channel: 'email',
        destination: email,
        subject: rendered.subject,
        body: rendered.body,
        auditBody: rendered.auditBody,
        sourceTemplateId: rendered.sourceTemplateId,
        sourceTemplateKey: rendered.sourceTemplateKey,
        sourceTemplateVersion: rendered.sourceTemplateVersion,
        priority: isSync ? 1 : 5,
        dispatchMode: payload.dispatchMode ?? 'outbox',
        idempotencyKey: `assess:${payload.appointmentId}:${payload.formId || 'default'}:email:${payload.attemptKey ?? 'initial'}`,
      });
      console.info(
        `[AssessmentDispatcherService:email:response] appointmentId=${payload.appointmentId} formId=${payload.formId} status=${response.status} messageId=${response.messageId} providerType=${response.providerType}`
      );
      return {
        status: response.status === 'dispatched' ? 'sent' : 'queued',
        messageId: response.messageId,
        providerType: response.providerType,
      };
    } catch (err) {
      console.error(
        `[AssessmentDispatcherService:email:failed] appointmentId=${payload.appointmentId} formId=${payload.formId} email="${email}" error=${err instanceof Error ? err.message : String(err)}`,
        err
      );
      return classifyProviderError(err);
    }
  }

  async dispatchAssessmentInvitation(
    payload: AssessmentDispatchPayload
  ): Promise<GeneratedAssessmentUrl> {
    const formId = payload.formId || ASSESSMENT_CONFIG.primaryFormId;
    const catalogRepo = this.deps.catalogRepo ?? assessmentFormCatalogRepository;
    let resolvedFormDef = null;
    if (
      !payload.formSchema ||
      !payload.baseFormUrl ||
      (!payload.formTitleAr && !payload.dispatchMessageAr)
    ) {
      try {
        resolvedFormDef = await catalogRepo.findByFormId(formId);
      } catch (err) {
        console.warn(`[AssessmentDispatcherService] Catalog lookup warning for "${formId}":`, err);
      }
    }

    const effectiveSchema = payload.formSchema ?? resolvedFormDef?.formSchema ?? null;
    const effectiveBaseUrl = payload.baseFormUrl || resolvedFormDef?.baseUrl;
    const effectiveUrlParams = payload.urlParamsMapping ?? resolvedFormDef?.urlParams;
    const effectiveFormTitleAr = payload.formTitleAr ?? resolvedFormDef?.titleAr ?? null;
    const effectiveDefaultTemplateId =
      payload.defaultTemplateId ?? resolvedFormDef?.defaultTemplateId ?? null;
    const effectiveLocale = resolveRecipientLocale({});

    const modality =
      payload.modality ??
      (this.deps.resolveModality
        ? await this.deps.resolveModality(payload.appointmentId)
        : await resolveAppointmentModality(payload.appointmentId));

    let effectiveVitals = payload.vitals;
    let effectiveEmail = payload.patientEmail;
    let effectiveOccupation = payload.patientOccupation ?? null;
    let effectiveGender = payload.patientGender ?? effectiveVitals?.gender ?? null;
    if (effectiveVitals === undefined || (effectiveOccupation === null && !this.deps.resolvePrefill)) {
      try {
        const prefill = this.deps.resolvePrefill
          ? await this.deps.resolvePrefill({
              appointmentId: payload.appointmentId,
              patientId: payload.patientId,
            })
          : await resolveAppointmentAssessmentPrefill({
              appointmentId: payload.appointmentId,
              patientId: payload.patientId,
            });
        if (effectiveVitals === undefined) {
          effectiveVitals = prefill.vitals;
        }
        if (!effectiveEmail && prefill.patientEmail) {
          effectiveEmail = prefill.patientEmail;
        }
        if (!effectiveOccupation && prefill.occupation) {
          effectiveOccupation = prefill.occupation;
        }
        if (!effectiveGender && prefill.vitals?.gender) {
          effectiveGender = prefill.vitals.gender;
        }
      } catch (err) {
        console.warn(
          `[AssessmentDispatcherService] Prefill lookup warning for ${payload.appointmentId}:`,
          err
        );
      }
    }

    const prereqEval = evaluateFormPrerequisites({
      formSchema: effectiveSchema,
      modality,
      prefill: {
        patientCode: payload.patientId,
        appointmentId: payload.appointmentId,
        patientPhone: payload.patientPhone,
        patientName: payload.patientName,
        patientEmail: effectiveEmail,
        vitals: effectiveVitals,
      },
    });

    const filteredChannels = payload.targetChannels.filter(
      (c): c is DispatchChannel => c === 'whatsapp' || c === 'email'
    );
    const primaryChannel: DispatchChannel = filteredChannels[0] ?? ASSESSMENT_CONFIG.dispatch.primaryChannel;

    if (!prereqEval.satisfied && prereqEval.blockDispatch) {
      await this.getDispatchRepository().upsertInitial({
        appointmentId: payload.appointmentId,
        patientId: payload.patientId,
        patientName: payload.patientName,
        patientPhone: payload.patientPhone || null,
        patientEmail: isSyntheticEmail(effectiveEmail) ? null : effectiveEmail ?? null,
        formId,
        assessmentUrl: '',
        primaryChannel,
        dispatchStatus: 'awaiting_prerequisites',
        autoDispatchWhenReady: Boolean(payload.autoDispatchOnUnlock),
        autoDispatchChannels: filteredChannels.length > 0 ? filteredChannels : [primaryChannel],
      });

      return {
        appointmentId: payload.appointmentId,
        patientId: payload.patientId,
        targetUrl: '',
        dispatchStatus: 'awaiting_prerequisites',
        missingPrerequisites: prereqEval.missingKeys,
        channelResults: { whatsapp: false, email: false },
        channelOutcomes: {},
        providerMessageId: null,
        lastError: null,
        dispatchedAt: new Date().toISOString(),
      };
    }

    const targetUrl = this.generatePersonalizedAssessmentUrl({
      appointmentId: payload.appointmentId,
      patientId: payload.patientId,
      patientName: payload.patientName,
      patientPhone: payload.patientPhone,
      patientEmail: effectiveEmail,
      vitals: effectiveVitals,
      modality,
      formId,
      baseFormUrl: effectiveBaseUrl,
      urlParamsMapping: effectiveUrlParams,
      formSchema: effectiveSchema,
    });

    const tenantId = payload.tenantId?.trim() || getRequiredDefaultTenantId();
    const resolveSalutation = this.deps.resolveSalutation ?? resolvePatientSalutationForPatient;
    const salutation = await resolveSalutation({
      tenantId,
      patientName: payload.patientName,
      occupation: effectiveOccupation,
      gender: effectiveGender,
      locale: 'ar',
    });
    const outcomes: GeneratedAssessmentUrl['channelOutcomes'] = {};

    if (payload.targetChannels.includes('whatsapp')) {
      outcomes.whatsapp = await this.sendWhatsAppChannel(payload, targetUrl, tenantId, {
        salutation,
        formTitle: effectiveFormTitleAr,
        defaultTemplateId: effectiveDefaultTemplateId,
        locale: effectiveLocale,
      });
    }
    if (payload.targetChannels.includes('email')) {
      outcomes.email = await this.sendEmailChannel(
        { ...payload, patientEmail: effectiveEmail },
        targetUrl,
        tenantId,
        {
          salutation,
          formTitle: effectiveFormTitleAr,
          defaultTemplateId: effectiveDefaultTemplateId,
          locale: effectiveLocale,
        }
      );
    }

    const dispatchStatus = resolveAggregateStatus(outcomes);
    const errors = [outcomes.whatsapp?.error, outcomes.email?.error].filter(
      (msg): msg is string => Boolean(msg)
    );
    const lastError = errors.length > 0 ? errors.join(' | ') : null;
    const providerMessageId =
      outcomes.whatsapp?.messageId ?? outcomes.email?.messageId ?? null;

    await this.getDispatchRepository().upsertInitial({
      appointmentId: payload.appointmentId,
      patientId: payload.patientId,
      patientName: payload.patientName,
      patientPhone: payload.patientPhone || null,
      patientEmail: isSyntheticEmail(effectiveEmail) ? null : effectiveEmail ?? null,
      formId,
      assessmentUrl: targetUrl,
      primaryChannel,
      dispatchStatus: 'pending',
      autoDispatchWhenReady: false,
    });

    await this.getDispatchRepository().markAttemptOutcome(
      payload.appointmentId,
      formId,
      {
        dispatchStatus,
        channelResults: outcomes,
        providerMessageId,
        lastError,
        autoDispatchWhenReady: false,
      }
    );

    return {
      appointmentId: payload.appointmentId,
      patientId: payload.patientId,
      targetUrl,
      dispatchStatus,
      channelResults: {
        whatsapp: outcomes.whatsapp?.status === 'sent',
        email: outcomes.email?.status === 'sent',
      },
      channelOutcomes: outcomes,
      providerMessageId,
      lastError,
      dispatchedAt: new Date().toISOString(),
    };
  }
}
