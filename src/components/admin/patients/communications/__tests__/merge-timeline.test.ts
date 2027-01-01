import { describe, it, expect } from 'vitest';
import { mergeTimelineMessages } from '../merge-timeline';
import type { PatientTimelineMessageDTO } from '@/lib/communications/patient-communications.service';

function makeMessage(overrides: Partial<PatientTimelineMessageDTO>): PatientTimelineMessageDTO {
  return {
    id: 'm1',
    channel: 'whatsapp',
    direction: 'outbound',
    origin: 'direct',
    status: 'dispatched',
    subject: null,
    body: 'Hello',
    destination: '+201000000000',
    timestamp: '2027-01-01 10:00:00',
    errorMessage: null,
    workflowInstanceId: null,
    resourceTitle: null,
    resourceUrl: null,
    resourceProviderKey: null,
    matchedVariantKey: null,
    entitlementGranted: false,
    ...overrides,
  };
}

describe('mergeTimelineMessages', () => {
  it('deduplicates by id, updates status in-place, preserves older messages, and sorts ascending', () => {
    const older = makeMessage({
      id: 'm-old',
      timestamp: '2027-01-01 08:00:00',
      body: 'Older paginated message',
    });
    const existing = makeMessage({
      id: 'm-1',
      timestamp: '2027-01-01 10:00:00',
      status: 'queued',
    });
    const updated = makeMessage({
      id: 'm-1',
      timestamp: '2027-01-01 10:00:00',
      status: 'read',
    });
    const newest = makeMessage({
      id: 'm-2',
      timestamp: '2027-01-01 11:00:00',
      direction: 'inbound',
      origin: 'inbound',
      body: 'Patient reply',
    });

    const merged = mergeTimelineMessages([older, existing], [newest, updated]);

    expect(merged.map((m) => m.id)).toEqual(['m-old', 'm-1', 'm-2']);
    expect(merged[0].body).toBe('Older paginated message');
    expect(merged[1].status).toBe('read');
    expect(merged[2].body).toBe('Patient reply');
  });
});
