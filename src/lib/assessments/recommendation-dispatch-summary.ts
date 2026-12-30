import crypto from 'node:crypto';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { TEMPLATE_CHANNELS, type PatientCommunicationChannel } from '@/config/resources';
import type {
  RecommendationDispatchAttempt,
  RecommendationDispatchStatus,
  RecommendationDispatchSummary,
} from '@/modules/assessments/domain/assessment.types';
import type { CommunicationMessageEntity } from '@/server/db/schema';

/**
 * Deterministic SHA-256 fingerprint of normalized recommendation text used to detect
 * whether public recommendations were edited after the latest patient send.
 */
export function computeRecommendationContentHash(text: string | null | undefined): string {
  const normalized = (text ?? '').trim().replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

export function isAssessmentRecommendationMessage(msg: CommunicationMessageEntity): boolean {
  if (msg.source_module !== ASSESSMENT_CONFIG.dispatch.sourceModule) return false;
  if (msg.direction === 'inbound') return false;
  const meta = msg.metadata_json;
  return Boolean(meta && meta.kind === ASSESSMENT_CONFIG.recommendations.messageKind);
}

function normalizeChannel(raw: string): PatientCommunicationChannel {
  return (TEMPLATE_CHANNELS as readonly string[]).includes(raw)
    ? (raw as PatientCommunicationChannel)
    : 'in_app';
}

function resolveAttemptStatus(msg: CommunicationMessageEntity): RecommendationDispatchStatus {
  const meta = msg.metadata_json;
  const isManual =
    msg.provider_type === ASSESSMENT_CONFIG.recommendations.manualProviderType ||
    meta?.deliveryPath === ASSESSMENT_CONFIG.recommendations.manualDeliveryPath;
  if (isManual) return 'manual';
  return msg.status;
}

function mapMessageToAttempt(msg: CommunicationMessageEntity): RecommendationDispatchAttempt {
  const meta = (msg.metadata_json ?? {}) as Record<string, unknown>;
  const deliveryPath =
    meta.deliveryPath === ASSESSMENT_CONFIG.recommendations.manualDeliveryPath
      ? 'manual_wa_me'
      : 'auto';

  return {
    messageId: msg.id,
    channel: normalizeChannel(msg.channel),
    status: resolveAttemptStatus(msg),
    deliveryPath,
    destination: msg.destination,
    subject: msg.subject ?? null,
    body: msg.body ?? '',
    templateSlug: typeof meta.templateSlug === 'string' ? meta.templateSlug : null,
    sentBy:
      typeof meta.confirmedBy === 'string'
        ? meta.confirmedBy
        : typeof meta.authorUserId === 'string'
          ? meta.authorUserId
          : null,
    sentAt: msg.dispatched_at || msg.created_at,
    deliveredAt: msg.delivered_at ?? null,
    errorMessage: msg.error_message ?? null,
    contentHash: typeof meta.contentHash === 'string' ? meta.contentHash : null,
  };
}

export function createEmptyRecommendationDispatchSummary(): RecommendationDispatchSummary {
  return {
    status: 'not_sent',
    isOutdated: false,
    attemptCount: 0,
    latestChannel: null,
    latestMessageId: null,
    latestSentAt: null,
    latestDeliveredAt: null,
    latestSentBy: null,
    latestError: null,
    history: [],
  };
}

/**
 * Pure aggregator transforming Communication Center audit rows for a single assessment
 * into a live `RecommendationDispatchSummary` (including outdated-after-edit detection).
 */
export function summarizeRecommendationDispatches(
  messages: readonly CommunicationMessageEntity[],
  currentPublicRecommendations?: string | null
): RecommendationDispatchSummary {
  const relevant = messages
    .filter(isAssessmentRecommendationMessage)
    .map(mapMessageToAttempt)
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt));

  if (relevant.length === 0) {
    return createEmptyRecommendationDispatchSummary();
  }

  const latest = relevant[0];
  const latestSuccessful = relevant.find(
    (a) => a.status !== 'failed' && a.status !== 'bounced'
  );
  const currentTrimmed = (currentPublicRecommendations ?? '').trim();
  const isOutdated = Boolean(
    latestSuccessful &&
      currentTrimmed &&
      latestSuccessful.contentHash &&
      latestSuccessful.contentHash !== computeRecommendationContentHash(currentTrimmed)
  );

  return {
    status: latest.status,
    isOutdated,
    attemptCount: relevant.length,
    latestChannel: latest.channel,
    latestMessageId: latest.messageId,
    latestSentAt: latest.sentAt,
    latestDeliveredAt: latest.deliveredAt ?? null,
    latestSentBy: latest.sentBy ?? null,
    latestError: latest.errorMessage ?? null,
    history: relevant,
  };
}

/**
 * Groups batched `communication_messages` rows by `correlation_id` (assessment ID) and
 * summarizes each assessment's latest recommendation dispatch status without N+1 queries.
 */
export function groupRecommendationDispatchesByAssessmentId(
  messages: readonly CommunicationMessageEntity[],
  publicRecommendationsByAssessmentId?: Readonly<Record<string, string | null | undefined>>
): Record<string, RecommendationDispatchSummary> {
  const byId = new Map<string, CommunicationMessageEntity[]>();
  for (const msg of messages) {
    if (!msg.correlation_id || !isAssessmentRecommendationMessage(msg)) continue;
    const list = byId.get(msg.correlation_id);
    if (list) {
      list.push(msg);
    } else {
      byId.set(msg.correlation_id, [msg]);
    }
  }

  const summaries: Record<string, RecommendationDispatchSummary> = {};
  for (const [assessmentId, list] of byId.entries()) {
    summaries[assessmentId] = summarizeRecommendationDispatches(
      list,
      publicRecommendationsByAssessmentId?.[assessmentId]
    );
  }
  return summaries;
}
