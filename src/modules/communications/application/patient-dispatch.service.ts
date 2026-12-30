import crypto from 'node:crypto';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type { EntitlementSourceModule, PatientCommunicationChannel } from '@/config/resources';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { getPatientProfile } from '@/lib/erpnext/services';
import { cleanPhoneNumber } from '@/lib/phoneUtils';
import { resourceCatalogService } from '@/modules/resources/application/resource-catalog.service';
import type {
  ResolvedResourcePayload,
  ResourceRef,
} from '@/modules/resources/domain/resource.types';
import { inAppFeedService } from '@/modules/notifications/application/in-app-feed.service';
import { communicationMessageRepo } from '../infrastructure/communication-message.repo';
import { telegramLinkRepo } from '../infrastructure/telegram-link.repo';
import { communicationService } from './communication.service';

export class InvalidChannelDestinationError extends Error {
  constructor(
    public readonly channel: PatientCommunicationChannel,
    message: string
  ) {
    super(`[PatientDispatchService] ${message}`);
    this.name = 'InvalidChannelDestinationError';
  }
}

export interface PatientDispatchRequest {
  readonly tenantId: string;
  readonly branchId?: string | null;
  readonly patientId: string;
  readonly customerId?: string | null;
  readonly channel: PatientCommunicationChannel;
  readonly subject?: string | null;
  readonly body: string;
  readonly auditBody?: string | null;
  readonly sourceTemplateId?: string | null;
  readonly sourceTemplateKey?: string | null;
  readonly sourceTemplateVersion?: number | null;
  readonly metaHsm?: {
    readonly templateName: string;
    readonly languageCode: string;
    readonly positionalParameters: readonly string[];
  } | null;
  readonly resourceRef?: ResourceRef | null;
  readonly resolvedResource?: ResolvedResourcePayload | null;
  readonly grantEntitlement?: boolean;
  readonly sendAsDocument?: boolean;
  readonly authorUserId?: string | null;
  readonly sourceModule: 'chat' | 'workflows' | 'notifications' | 'assessments';
  readonly correlationId?: string | null;
  readonly metadata?: Record<string, unknown> | null;
  readonly idempotencyKey?: string | null;
  readonly workflowInstanceId?: string | null;
  readonly dispatchMode?: 'sync' | 'outbox';
  readonly locale?: 'ar' | 'en';
}

export interface PatientDispatchResult {
  readonly messageId: string;
  readonly status: 'queued' | 'dispatched';
  readonly channel: PatientCommunicationChannel;
  readonly providerType: string;
  readonly entitlementGranted: boolean;
  readonly resolvedResource: ResolvedResourcePayload | null;
}

function isSyntheticEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(ASSESSMENT_CONFIG.syntheticEmailDomain);
}

/**
 * Unified Patient Messaging Dispatch Service.
 * - Routes `in_app` directly through `inAppFeedService` + writes synchronized audit row
 *   (never crashes providerVaultService looking for an external vendor account).
 * - Validates destinations loudly for WhatsApp/SMS/Email/Telegram.
 * - Resolves attached resources and idempotently grants Customer digital product entitlements when requested.
 */
function mapDispatchSourceToEntitlementSource(
  sourceModule: PatientDispatchRequest['sourceModule']
): EntitlementSourceModule {
  if (sourceModule === 'workflows') return 'workflows';
  if (sourceModule === 'chat') return 'chat';
  return 'manual';
}

export class PatientDispatchService {
  async sendToPatient(request: PatientDispatchRequest): Promise<PatientDispatchResult> {
    ensureResourceProvidersBootstrapped();
    const patient = await getPatientProfile(request.patientId);
    if (!patient) {
      throw new Error(`[PatientDispatchService] Patient "${request.patientId}" not found.`);
    }

    const effectiveCustomerId = request.customerId ?? patient.customer ?? null;

    // 1. Resolve attached resource if not already resolved
    let resolvedResource = request.resolvedResource ?? null;
    if (!resolvedResource && request.resourceRef) {
      resolvedResource = await resourceCatalogService.resolveResourceForPatient(
        request.resourceRef,
        {
          tenantId: request.tenantId,
          patientId: patient.name,
          customerId: effectiveCustomerId,
          patientName: patient.patient_name || patient.name,
          patientPhone: patient.mobile ?? null,
          patientEmail: patient.email ?? null,
          patientSex: patient.sex ?? null,
          primaryGoal:
            typeof (patient as Record<string, unknown>).custom_primary_goal === 'string'
              ? String((patient as Record<string, unknown>).custom_primary_goal)
              : null,
          locale: request.locale ?? 'ar',
          actorId: request.authorUserId ?? 'system',
        }
      );
    }

    // 2. Grant Customer resource entitlement idempotently via owning provider port
    let entitlementGranted = false;
    if (request.grantEntitlement && resolvedResource?.entitlementAvailable) {
      if (!effectiveCustomerId) {
        throw new Error(
          `[PatientDispatchService] Cannot grant resource entitlement: patient "${patient.name}" has no linked Customer record.`
        );
      }
      await resourceCatalogService.grantResourceEntitlement(resolvedResource.ref, {
        tenantId: request.tenantId,
        customerId: effectiveCustomerId,
        patientId: patient.name,
        allowDownload: true,
        grantedBy: request.authorUserId ?? 'system',
        sourceModule: mapDispatchSourceToEntitlementSource(request.sourceModule),
      });
      entitlementGranted = true;
    }

    const finalUrl = resolvedResource?.directDownloadUrl ?? resolvedResource?.url ?? null;
    const finalSubject = request.subject?.trim() || resolvedResource?.suggestedSubject || null;
    const metadata: Record<string, unknown> = {
      ...(request.metadata ?? {}),
      ...(resolvedResource ? { resourceRef: resolvedResource.ref, resourceTitle: resolvedResource.title, resourceUrl: finalUrl, matchedVariantKey: resolvedResource.matchedVariantKey } : {}),
      ...(request.workflowInstanceId ? { workflowInstanceId: request.workflowInstanceId } : {}),
      ...(entitlementGranted ? { entitlementGranted: true } : {}),
      ...(request.authorUserId ? { authorUserId: request.authorUserId } : {}),
    };

    // 3. Route `in_app` directly via InAppFeedService + audit row in communication_messages
    if (request.channel === 'in_app') {
      const messageId = crypto.randomUUID();
      await inAppFeedService.createNotification({
        id: messageId,
        tenantId: request.tenantId,
        recipientUserId: patient.name,
        category: 'clinical',
        priority: 'normal',
        title: finalSubject || 'NutriShift Message',
        message: request.body,
        actionUrl: finalUrl ?? undefined,
        metadataJson: metadata,
      });

      await communicationMessageRepo.create({
        id: messageId,
        tenantId: request.tenantId,
        branchId: request.branchId ?? null,
        correlationId: request.correlationId ?? request.workflowInstanceId ?? null,
        sourceModule: request.sourceModule,
        direction: 'outbound',
        recipientId: patient.name,
        channel: 'in_app',
        providerAccountId: null,
        providerType: 'internal_in_app',
        destination: patient.name,
        subject: finalSubject,
        body: request.auditBody ?? request.body,
        metadataJson: metadata,
        templateId: request.sourceTemplateId ?? null,
        templateKey: request.sourceTemplateKey ?? null,
        templateVersion: request.sourceTemplateVersion ?? null,
        status: 'dispatched',
        dispatchedAt: undefined,
      });

      return {
        messageId,
        status: 'dispatched',
        channel: 'in_app',
        providerType: 'internal_in_app',
        entitlementGranted,
        resolvedResource,
      };
    }

    // 4. Resolve and validate external destination loudly
    const destination = await this.resolveExternalDestination(request.tenantId, patient, request.channel);

    // 5. Optional PDF attachment
    const attachments =
      request.sendAsDocument && finalUrl
        ? [
            {
              filename: resolvedResource?.attachmentFilename || 'resource.pdf',
              mimeType: 'application/pdf',
              content: '',
              url: finalUrl,
              caption: request.body,
            },
          ]
        : undefined;

    const commRes = await communicationService.sendMessage({
      tenantId: request.tenantId,
      branchId: request.branchId ?? null,
      sourceModule: request.sourceModule,
      direction: 'outbound',
      correlationId: request.correlationId ?? request.workflowInstanceId ?? null,
      authorUserId: request.authorUserId ?? null,
      recipientId: patient.name,
      channel: request.channel,
      destination,
      subject: finalSubject ?? undefined,
      body: request.body,
      auditBody: request.auditBody ?? null,
      sourceTemplateId: request.sourceTemplateId ?? null,
      sourceTemplateKey: request.sourceTemplateKey ?? null,
      sourceTemplateVersion: request.sourceTemplateVersion ?? null,
      metaHsm: request.metaHsm ?? null,
      metadata,
      attachments,
      priority: request.sourceModule === 'chat' ? 1 : 5,
      dispatchMode: request.dispatchMode ?? (request.sourceModule === 'chat' ? 'sync' : 'outbox'),
      idempotencyKey: request.idempotencyKey ?? undefined,
    });

    return {
      messageId: commRes.messageId,
      status: commRes.status,
      channel: request.channel,
      providerType: commRes.providerType,
      entitlementGranted,
      resolvedResource,
    };
  }

  private async resolveExternalDestination(
    tenantId: string,
    patient: { name: string; mobile?: string | null; email?: string | null },
    channel: Exclude<PatientCommunicationChannel, 'in_app'>
  ): Promise<string> {
    if (channel === 'whatsapp' || channel === 'sms') {
      const cleaned = cleanPhoneNumber(patient.mobile ?? '');
      if (!cleaned || cleaned.length < 8) {
        throw new InvalidChannelDestinationError(
          channel,
          `Patient "${patient.name}" has no valid phone number registered.`
        );
      }
      return cleaned;
    }

    if (channel === 'email') {
      const email = (patient.email ?? '').trim();
      if (!email) {
        throw new InvalidChannelDestinationError(
          channel,
          `Patient "${patient.name}" has no email address registered.`
        );
      }
      if (isSyntheticEmail(email)) {
        throw new InvalidChannelDestinationError(
          channel,
          `Patient "${patient.name}" only has a synthetic email (${email}) which cannot receive messages.`
        );
      }
      return email;
    }

    const telegramLink = await telegramLinkRepo.findByPatient(tenantId, patient.name);
    if (!telegramLink?.chat_id) {
      throw new InvalidChannelDestinationError(
        channel,
        `Patient "${patient.name}" has not linked their Telegram account yet.`
      );
    }
    return telegramLink.chat_id;
  }
}

export const patientDispatchService = new PatientDispatchService();
