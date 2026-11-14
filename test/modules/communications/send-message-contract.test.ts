import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { communicationService } from '@/modules/communications/application/communication.service';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { outboxRepo } from '@/lib/outbox/outbox.repo';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('CommunicationService Dual-Mode Dispatch Contract (User Story 3 - T040)', () => {
  const originalVaultKey = process.env.COMMUNICATION_VAULT_KEY;
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    communicationMessageRepo.clear();
    providerAccountRepo.clear();
    outboxRepo.clearInMemoryStore();

    // Create a mock provider account
    await providerAccountRepo.saveAccount({
      tenantId: 'tenant-contract-test',
      channel: 'email',
      providerType: 'resend',
      accountName: 'Clinic Resend',
      senderIdentity: 'noreply@nutrishift.app',
      unencryptedConfig: {
        apiKey: 're_test_key_123',
        fromEmail: 'noreply@nutrishift.app',
        fromName: 'Nutrishift',
      },
      isDefault: true,
    });

    // Mock fetch for Resend adapter
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 'resend_msg_test_1' }),
      text: async () => JSON.stringify({ id: 'resend_msg_test_1' }),
    } as unknown as Response);
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalVaultKey;
    globalThis.fetch = originalFetch;
  });

  it('executes synchronous inline dispatch for priority-1 messages, returning status: "dispatched"', async () => {
    const response = await communicationService.sendMessage({
      tenantId: 'tenant-contract-test',
      sourceModule: 'auth',
      recipientId: 'user_otp',
      channel: 'email',
      destination: 'patient@example.com',
      subject: 'Your Login Code',
      body: 'Code: 123456',
      priority: 1, // Urgent / OTP
    });

    expect(response.status).toBe('dispatched');
    expect(response.messageId).toBeDefined();
    expect(response.dispatchedAt).toBeInstanceOf(Date);

    // Verify message status in repo is dispatched
    const msg = await communicationMessageRepo.findById(response.messageId);
    expect(msg?.status).toBe('dispatched');

    // Outbox should have 0 pending events because priority 1 was executed synchronously
    const outboxEvents = await outboxRepo.pollPending(10);
    expect(outboxEvents).toHaveLength(0);
  });

  it('writes to outbox and returns status: "queued" with dispatchedAt: null for priority-10 messages', async () => {
    const response = await communicationService.sendMessage({
      tenantId: 'tenant-contract-test',
      sourceModule: 'campaigns',
      recipientId: 'user_promo',
      channel: 'email',
      destination: 'promo@example.com',
      subject: 'Special Offer',
      body: 'Check out our seasonal packages!',
      priority: 10, // Batch / low priority
    });

    expect(response.status).toBe('queued');
    expect(response.messageId).toBeDefined();
    expect(response.dispatchedAt).toBeNull();

    // Verify message status in repo is queued
    const msg = await communicationMessageRepo.findById(response.messageId);
    expect(msg?.status).toBe('queued');

    // Outbox should contain pending event
    const outboxEvents = await outboxRepo.pollPending(10);
    expect(outboxEvents).toHaveLength(1);
    expect(outboxEvents[0].event_type).toBe('comm.dispatch.standard');
    expect(outboxEvents[0].aggregate_id).toBe(response.messageId);
  });

  it('respects explicit dispatchMode: "sync" even for priority-5 messages', async () => {
    const response = await communicationService.sendMessage({
      tenantId: 'tenant-contract-test',
      sourceModule: 'billing',
      recipientId: 'user_inv',
      channel: 'email',
      destination: 'billing@example.com',
      subject: 'Invoice Ready',
      body: 'Your invoice is ready.',
      priority: 5,
      dispatchMode: 'sync',
    });

    expect(response.status).toBe('dispatched');
    expect(response.dispatchedAt).toBeInstanceOf(Date);
  });
});
