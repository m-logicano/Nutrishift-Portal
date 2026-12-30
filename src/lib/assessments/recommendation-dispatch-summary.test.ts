import { describe, expect, it } from 'vitest';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type { CommunicationMessageEntity } from '@/server/db/schema';
import {
  computeRecommendationContentHash,
  groupRecommendationDispatchesByAssessmentId,
  summarizeRecommendationDispatches,
} from './recommendation-dispatch-summary';

function makeMessage(
  overrides: Partial<CommunicationMessageEntity> = {}
): CommunicationMessageEntity {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    tenant_id: 'tenant-1',
    branch_id: null,
    correlation_id: 'assess-1',
    source_module: ASSESSMENT_CONFIG.dispatch.sourceModule,
    direction: 'outbound',
    recipient_id: 'PAT-001',
    channel: 'whatsapp',
    provider_account_id: 'acc-1',
    provider_type: 'evolution_api',
    destination: '201012345678',
    subject: null,
    body: 'Drink 2.5L water daily.',
    metadata_json: {
      kind: ASSESSMENT_CONFIG.recommendations.messageKind,
      deliveryPath: 'auto',
      authorUserId: 'dr.ali@nutrishift.com',
      contentHash: computeRecommendationContentHash('Drink 2.5L water daily.'),
    },
    status: 'delivered',
    provider_message_id: 'prov-1',
    error_code: null,
    error_message: null,
    dispatched_at: '2026-12-29 10:00:00',
    delivered_at: '2026-12-29 10:00:05',
    created_at: '2026-12-29 10:00:00',
    ...overrides,
  };
}

describe('recommendation-dispatch-summary', () => {
  it('returns not_sent summary when no matching recommendation messages exist', () => {
    const unrelatedLinkMsg = makeMessage({
      metadata_json: { kind: 'assessment_link_dispatch' },
    });
    const inboundMsg = makeMessage({ direction: 'inbound' });

    const summary = summarizeRecommendationDispatches(
      [unrelatedLinkMsg, inboundMsg],
      'Increase protein'
    );

    expect(summary.status).toBe('not_sent');
    expect(summary.attemptCount).toBe(0);
    expect(summary.isOutdated).toBe(false);
    expect(summary.history).toEqual([]);
  });

  it('tracks live webhook delivery status and detects outdated recommendations after edits', () => {
    const msg = makeMessage({ status: 'read' });

    const fresh = summarizeRecommendationDispatches([msg], 'Drink 2.5L water daily.');
    expect(fresh.status).toBe('read');
    expect(fresh.isOutdated).toBe(false);
    expect(fresh.attemptCount).toBe(1);
    expect(fresh.latestChannel).toBe('whatsapp');
    expect(fresh.latestSentBy).toBe('dr.ali@nutrishift.com');

    const edited = summarizeRecommendationDispatches(
      [msg],
      'Drink 3L water daily and add evening walk.'
    );
    expect(edited.status).toBe('read');
    expect(edited.isOutdated).toBe(true);
  });

  it('maps manual WhatsApp confirmation rows to manual status', () => {
    const manualMsg = makeMessage({
      provider_type: ASSESSMENT_CONFIG.recommendations.manualProviderType,
      status: 'dispatched',
      metadata_json: {
        kind: ASSESSMENT_CONFIG.recommendations.messageKind,
        deliveryPath: ASSESSMENT_CONFIG.recommendations.manualDeliveryPath,
        confirmedBy: 'Dr. Sara',
        contentHash: computeRecommendationContentHash('Low glycemic breakfast'),
      },
    });

    const summary = summarizeRecommendationDispatches([manualMsg], 'Low glycemic breakfast');
    expect(summary.status).toBe('manual');
    expect(summary.latestSentBy).toBe('Dr. Sara');
    expect(summary.isOutdated).toBe(false);
    expect(summary.history[0]?.deliveryPath).toBe('manual_wa_me');
  });

  it('groups batched messages by assessment ID accurately', () => {
    const m1 = makeMessage({
      id: '11111111-1111-4111-8111-111111111111',
      correlation_id: 'assess-A',
      status: 'failed',
      error_message: 'Provider timeout',
      dispatched_at: '2026-12-29 09:00:00',
    });
    const m2 = makeMessage({
      id: '22222222-2222-4222-8222-222222222222',
      correlation_id: 'assess-A',
      channel: 'email',
      status: 'delivered',
      dispatched_at: '2026-12-29 11:00:00',
    });
    const m3 = makeMessage({
      id: '33333333-3333-4333-8333-333333333333',
      correlation_id: 'assess-B',
      status: 'queued',
      dispatched_at: '2026-12-29 12:00:00',
    });

    const grouped = groupRecommendationDispatchesByAssessmentId([m1, m2, m3], {
      'assess-A': 'Drink 2.5L water daily.',
      'assess-B': 'Different text now',
    });

    expect(grouped['assess-A']?.status).toBe('delivered');
    expect(grouped['assess-A']?.latestChannel).toBe('email');
    expect(grouped['assess-A']?.attemptCount).toBe(2);
    expect(grouped['assess-A']?.isOutdated).toBe(false);

    expect(grouped['assess-B']?.status).toBe('queued');
    expect(grouped['assess-B']?.isOutdated).toBe(true);
  });
});
