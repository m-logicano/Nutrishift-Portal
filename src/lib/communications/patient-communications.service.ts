import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { getRequiredDefaultTenantId } from '@/config/communications';
import {
  RESOURCE_CONFIG,
  TEMPLATE_CHANNELS,
  type PatientCommunicationChannel,
} from '@/config/resources';
import { getPatientProfile } from '@/lib/erpnext/services';
import { cleanPhoneNumber } from '@/lib/phoneUtils';
import {
  listPatientWorkflowInstances,
  type PatientWorkflowInstanceDTO,
} from '@/lib/workflows/patient-workflows.service';
import { requireStaff } from '@/lib/auth/guards';
import {
  hasPermission,
  resolveEffectivePermissions,
} from '@/modules/auth/application/permission-engine';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { telegramLinkRepo } from '@/modules/communications/infrastructure/telegram-link.repo';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';
import type { CommunicationMessageEntity } from '@/server/db/schema';

export type PatientTimelineOrigin =
  | 'direct'
  | 'automated'
  | 'inbound'
  | 'assessment'
  | 'notification';

export interface ChannelReadinessDTO {
  readonly channel: PatientCommunicationChannel;
  readonly ready: boolean;
  readonly destination: string | null;
  readonly unavailableReason: 'no_phone' | 'synthetic_email' | 'no_email' | 'telegram_unlinked' | 'no_provider' | null;
}

export interface PatientTimelineMessageDTO {
  readonly id: string;
  readonly channel: PatientCommunicationChannel;
  readonly direction: 'outbound' | 'inbound';
  readonly origin: PatientTimelineOrigin;
  readonly status: CommunicationMessageEntity['status'];
  readonly subject: string | null;
  readonly body: string;
  readonly destination: string;
  readonly timestamp: string;
  readonly errorMessage: string | null;
  readonly workflowInstanceId: string | null;
  readonly resourceTitle: string | null;
  readonly resourceUrl: string | null;
  readonly resourceProviderKey: string | null;
  readonly matchedVariantKey: string | null;
  readonly entitlementGranted: boolean;
}

export interface ManualWorkflowOptionDTO {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly triggerMode: 'manual' | 'both';
  readonly categoryTag: string | null;
}

export interface PatientCommunicationsSectionData {
  readonly channels: readonly ChannelReadinessDTO[];
  readonly messages: readonly PatientTimelineMessageDTO[];
  readonly nextCursor: string | null;
  readonly workflowRuns: readonly PatientWorkflowInstanceDTO[];
  readonly manualWorkflows: readonly ManualWorkflowOptionDTO[];
  readonly canSendDirect: boolean;
  readonly canTriggerWorkflows: boolean;
}

function isSyntheticEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(ASSESSMENT_CONFIG.syntheticEmailDomain);
}

function classifyOrigin(msg: CommunicationMessageEntity): PatientTimelineOrigin {
  if (msg.direction === 'inbound') return 'inbound';
  if (msg.source_module === 'workflows') return 'automated';
  if (msg.source_module === 'assessments') return 'assessment';
  if (msg.source_module === 'notifications') return 'notification';
  return 'direct';
}

function mapMessageToTimelineDto(msg: CommunicationMessageEntity): PatientTimelineMessageDTO {
  const meta = (msg.metadata_json ?? {}) as Record<string, unknown>;
  const resRef = meta.resourceRef as { providerKey?: string } | undefined;
  const channel: PatientCommunicationChannel =
    (TEMPLATE_CHANNELS as readonly string[]).includes(msg.channel)
      ? (msg.channel as PatientCommunicationChannel)
      : 'in_app';

  return {
    id: msg.id,
    channel,
    direction: msg.direction,
    origin: classifyOrigin(msg),
    status: msg.status,
    subject: msg.subject ?? null,
    body: msg.body ?? '',
    destination: msg.destination,
    timestamp: msg.dispatched_at || msg.created_at,
    errorMessage: msg.error_message ?? null,
    workflowInstanceId:
      typeof meta.workflowInstanceId === 'string' ? meta.workflowInstanceId : null,
    resourceTitle: typeof meta.resourceTitle === 'string' ? meta.resourceTitle : null,
    resourceUrl: typeof meta.resourceUrl === 'string' ? meta.resourceUrl : null,
    resourceProviderKey: resRef?.providerKey ?? null,
    matchedVariantKey:
      typeof meta.matchedVariantKey === 'string' ? meta.matchedVariantKey : null,
    entitlementGranted: Boolean(meta.entitlementGranted),
  };
}

/**
 * Pure server-side read service hydrating a single patient's communications context
 * (Rule 15 — never place in a 'use server' file).
 */
export async function getPatientCommunicationsSection(params: {
  readonly patientId: string;
  readonly tenantId?: string;
  readonly limit?: number;
  readonly before?: string;
}): Promise<PatientCommunicationsSectionData> {
  const tenantId = params.tenantId?.trim() || getRequiredDefaultTenantId();
  const patientId = params.patientId.trim();
  const limit = Math.min(
    Math.max(params.limit ?? RESOURCE_CONFIG.pagination.defaultTimelineLimit, 1),
    RESOURCE_CONFIG.pagination.maxTimelineLimit
  );

  const staff = await requireStaff();
  const [
    patient,
    telegramLink,
    providerAccounts,
    messagesPage,
    workflowRuns,
    manualDefs,
    effectivePerms,
  ] = await Promise.all([
    getPatientProfile(patientId),
    telegramLinkRepo.findByPatient(tenantId, patientId).catch(() => null),
    providerAccountRepo.listByTenant(tenantId).catch(() => []),
    communicationMessageRepo.findByRecipientPaginated(tenantId, patientId, {
      limit,
      before: params.before,
    }),
    listPatientWorkflowInstances({
      tenantId,
      patientId,
      limit: RESOURCE_CONFIG.pagination.defaultWorkflowRunsLimit,
    }).catch(() => [] as PatientWorkflowInstanceDTO[]),
    workflowDefinitionRepo.listManualTriggerable(tenantId).catch(() => []),
    resolveEffectivePermissions(staff.userId, staff.staffRole, false, staff.email),
  ]);

  const canSendDirect = hasPermission(effectivePerms, 'clinical:communications:send');
  const canTriggerWorkflows = hasPermission(effectivePerms, 'clinical:workflows:trigger');

  const enabledChannels = new Set(
    providerAccounts.filter((a) => a.isEnabled).map((a) => a.channel)
  );
  const cleanedPhone = cleanPhoneNumber(patient?.mobile ?? '');
  const hasValidPhone = Boolean(cleanedPhone && cleanedPhone.length >= 8);
  const rawEmail = (patient?.email ?? '').trim();
  const emailSynthetic = isSyntheticEmail(rawEmail);

  const channels: ChannelReadinessDTO[] = [
    {
      channel: 'whatsapp',
      ready: hasValidPhone,
      destination: hasValidPhone ? cleanedPhone : null,
      unavailableReason: !hasValidPhone ? 'no_phone' : enabledChannels.has('whatsapp') ? null : 'no_provider',
    },
    {
      channel: 'email',
      ready: Boolean(rawEmail && !emailSynthetic),
      destination: rawEmail && !emailSynthetic ? rawEmail : null,
      unavailableReason: !rawEmail ? 'no_email' : emailSynthetic ? 'synthetic_email' : null,
    },
    {
      channel: 'sms',
      ready: hasValidPhone,
      destination: hasValidPhone ? cleanedPhone : null,
      unavailableReason: !hasValidPhone ? 'no_phone' : null,
    },
    {
      channel: 'telegram',
      ready: Boolean(telegramLink?.chat_id),
      destination: telegramLink?.telegram_username
        ? `@${telegramLink.telegram_username}`
        : telegramLink?.chat_id ?? null,
      unavailableReason: telegramLink?.chat_id ? null : 'telegram_unlinked',
    },
    {
      channel: 'in_app',
      ready: true,
      destination: patientId,
      unavailableReason: null,
    },
  ];

  const messages = messagesPage.items
    .map(mapMessageToTimelineDto)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const manualWorkflows: ManualWorkflowOptionDTO[] = manualDefs.map((wf) => ({
    id: wf.id,
    name: wf.name,
    description: wf.description ?? null,
    triggerMode: wf.trigger_mode === 'both' ? 'both' : 'manual',
    categoryTag: wf.category_tag ?? null,
  }));

  return {
    channels,
    messages,
    nextCursor: messagesPage.nextCursor,
    workflowRuns,
    manualWorkflows,
    canSendDirect,
    canTriggerWorkflows,
  };
}
