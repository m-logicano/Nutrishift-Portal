import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { CommunicationService } from '@/modules/communications/application/communication.service';
import type { ICommunicationService } from '@/modules/communications/domain/contracts/communication-service';
import {
  renderTemplate,
  renderWhatsAppAssessmentMessage,
} from '@/modules/notifications/templates';
import type {
  AssessmentDispatchPayload,
  AssessmentPrefillVitals,
  ChannelDeliveryOutcome,
  DispatchStatus,
  InternalFormSchemaDefinition,
  UrlParamsMapping,
} from '../domain/assessment.types';
import type { IAssessmentDispatchRepository } from './ports/assessment.ports';
import { assessmentDispatchRepository } from '../infrastructure/repositories/assessment-dispatch.repo';

export interface GeneratedAssessmentUrl {
  appointmentId: string;
  patientId: string;
  targetUrl: string;
  dispatchStatus: DispatchStatus;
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
  dispatchRepo?: IAssessmentDispatchRepository;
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
    tenantId: string
  ): Promise<ChannelDeliveryOutcome> {
    const phone = payload.patientPhone.trim();
    if (!phone) {
      return { status: 'skipped_no_destination' };
    }

    try {
      const isSync = payload.dispatchMode === 'sync';
      const response = await this.getCommunicationService().sendMessage({
        tenantId,
        branchId: payload.branchId ?? null,
        sourceModule: ASSESSMENT_CONFIG.dispatch.sourceModule,
        correlationId: payload.appointmentId,
        recipientId: payload.patientId,
        channel: 'whatsapp',
        destination: phone,
        body: renderWhatsAppAssessmentMessage({
          patientName: payload.patientName,
          assessmentUrl: targetUrl,
        }),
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
    tenantId: string
  ): Promise<ChannelDeliveryOutcome> {
    const email = payload.patientEmail?.trim() ?? '';
    if (!email) {
      return { status: 'skipped_no_destination' };
    }
    if (isSyntheticEmail(email)) {
      return { status: 'skipped_synthetic_email' };
    }

    const rendered = renderTemplate('assessment_invitation', {
      patientName: payload.patientName,
      assessmentUrl: targetUrl,
    });

    try {
      const isSync = payload.dispatchMode === 'sync';
      const response = await this.getCommunicationService().sendMessage({
        tenantId,
        branchId: payload.branchId ?? null,
        sourceModule: ASSESSMENT_CONFIG.dispatch.sourceModule,
        correlationId: payload.appointmentId,
        recipientId: payload.patientId,
        channel: 'email',
        destination: email,
        subject: rendered.subject,
        body: rendered.body,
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
    const targetUrl = this.generatePersonalizedAssessmentUrl({
      appointmentId: payload.appointmentId,
      patientId: payload.patientId,
      patientName: payload.patientName,
      patientPhone: payload.patientPhone,
      patientEmail: payload.patientEmail,
      vitals: payload.vitals,
      formId: payload.formId,
      baseFormUrl: payload.baseFormUrl,
      urlParamsMapping: payload.urlParamsMapping,
      formSchema: payload.formSchema,
    });

    const tenantId = payload.tenantId?.trim() || getRequiredDefaultTenantId();
    const outcomes: GeneratedAssessmentUrl['channelOutcomes'] = {};

    if (payload.targetChannels.includes('whatsapp')) {
      outcomes.whatsapp = await this.sendWhatsAppChannel(payload, targetUrl, tenantId);
    }
    if (payload.targetChannels.includes('email')) {
      outcomes.email = await this.sendEmailChannel(payload, targetUrl, tenantId);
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
      patientEmail: isSyntheticEmail(payload.patientEmail) ? null : payload.patientEmail ?? null,
      formId: payload.formId || ASSESSMENT_CONFIG.primaryFormId,
      assessmentUrl: targetUrl,
      primaryChannel: ASSESSMENT_CONFIG.dispatch.primaryChannel,
    });

    await this.getDispatchRepository().markAttemptOutcome(
      payload.appointmentId,
      payload.formId || ASSESSMENT_CONFIG.primaryFormId,
      {
        dispatchStatus,
        channelResults: outcomes,
        providerMessageId,
        lastError,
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
