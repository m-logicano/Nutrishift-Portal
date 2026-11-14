import { describe, it, expect, beforeEach } from 'vitest';
import {
  communicationMessageRepo,
  MESSAGE_STATUS_ORDINAL,
  getAllowedSourceStatuses,
} from '@/modules/communications/infrastructure/communication-message.repo';

describe('Monotonic Message Status Transitions (User Story 2 - T026, T027, T028)', () => {
  beforeEach(() => {
    communicationMessageRepo.clear();
  });

  it('defines correct status ordinals and allowed predecessor states', () => {
    expect(MESSAGE_STATUS_ORDINAL.queued).toBeLessThan(MESSAGE_STATUS_ORDINAL.dispatched);
    expect(MESSAGE_STATUS_ORDINAL.dispatched).toBeLessThan(MESSAGE_STATUS_ORDINAL.delivered);
    expect(MESSAGE_STATUS_ORDINAL.delivered).toBeLessThan(MESSAGE_STATUS_ORDINAL.read);

    expect(getAllowedSourceStatuses('dispatched')).toEqual(['queued']);
    expect(getAllowedSourceStatuses('delivered')).toEqual(['queued', 'dispatched']);
    expect(getAllowedSourceStatuses('read')).toEqual(['queued', 'dispatched', 'delivered']);
    expect(getAllowedSourceStatuses('failed')).toEqual(['queued', 'dispatched']);
    expect(getAllowedSourceStatuses('bounced')).toEqual(['queued', 'dispatched']);
  });

  it('allows forward transitions: queued -> dispatched -> delivered -> read', async () => {
    const msg = await communicationMessageRepo.create({
      tenantId: 'tenant-test',
      sourceModule: 'test',
      recipientId: 'rec_1',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      destination: '+201000000001',
      status: 'queued',
    });

    // 1. queued -> dispatched
    const r1 = await communicationMessageRepo.updateStatus(msg.id, {
      status: 'dispatched',
      providerMessageId: 'p_123',
    });
    expect(r1).toEqual({ updated: true });
    let current = await communicationMessageRepo.findById(msg.id);
    expect(current?.status).toBe('dispatched');

    // 2. dispatched -> delivered
    const r2 = await communicationMessageRepo.updateStatus(msg.id, {
      status: 'delivered',
      deliveredAt: '2026-11-13 12:00:00',
    });
    expect(r2).toEqual({ updated: true });
    current = await communicationMessageRepo.findById(msg.id);
    expect(current?.status).toBe('delivered');

    // 3. delivered -> read
    const r3 = await communicationMessageRepo.updateStatus(msg.id, {
      status: 'read',
    });
    expect(r3).toEqual({ updated: true });
    current = await communicationMessageRepo.findById(msg.id);
    expect(current?.status).toBe('read');
  });

  it('rejects backwards regression: delivered -> dispatched and read -> delivered', async () => {
    const msg = await communicationMessageRepo.create({
      tenantId: 'tenant-test',
      sourceModule: 'test',
      recipientId: 'rec_2',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      destination: '+201000000002',
      status: 'queued',
    });

    await communicationMessageRepo.updateStatus(msg.id, { status: 'dispatched' });
    await communicationMessageRepo.updateStatus(msg.id, { status: 'delivered' });

    // Out-of-order 'dispatched' webhook arrives after 'delivered'
    const regressed = await communicationMessageRepo.updateStatus(msg.id, {
      status: 'dispatched',
    });
    expect(regressed).toEqual({ updated: false, reason: 'monotonic_guard' });

    const currentAfterDispatched = await communicationMessageRepo.findById(msg.id);
    expect(currentAfterDispatched?.status).toBe('delivered');

    // Advance to read
    await communicationMessageRepo.updateStatus(msg.id, { status: 'read' });

    // Out-of-order 'delivered' webhook arrives after 'read'
    const regressedDelivered = await communicationMessageRepo.updateStatus(msg.id, {
      status: 'delivered',
    });
    expect(regressedDelivered).toEqual({ updated: false, reason: 'monotonic_guard' });

    const currentAfterRead = await communicationMessageRepo.findById(msg.id);
    expect(currentAfterRead?.status).toBe('read');
  });

  it('rejects terminal state (failed) after message has already been delivered', async () => {
    const msg = await communicationMessageRepo.create({
      tenantId: 'tenant-test',
      sourceModule: 'test',
      recipientId: 'rec_3',
      channel: 'sms',
      providerType: 'generic_http',
      destination: '+201000000003',
      status: 'queued',
    });

    await communicationMessageRepo.updateStatus(msg.id, { status: 'dispatched' });
    await communicationMessageRepo.updateStatus(msg.id, { status: 'delivered' });

    const failAttempt = await communicationMessageRepo.updateStatus(msg.id, {
      status: 'failed',
      errorMessage: 'Late failure receipt',
    });
    expect(failAttempt).toEqual({ updated: false, reason: 'monotonic_guard' });

    const current = await communicationMessageRepo.findById(msg.id);
    expect(current?.status).toBe('delivered');
  });

  it('returns not_found when message ID does not exist', async () => {
    const result = await communicationMessageRepo.updateStatus('nonexistent-uuid', {
      status: 'dispatched',
    });
    expect(result).toEqual({ updated: false, reason: 'not_found' });
  });
});
