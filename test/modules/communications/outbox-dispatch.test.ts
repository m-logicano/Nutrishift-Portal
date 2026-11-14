import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { communicationService } from '@/modules/communications/application/communication.service';
import { providerAdapterRegistry } from '@/modules/communications/infrastructure/provider-adapter.registry';
import type { CommunicationOutboxPayload } from '@/modules/communications/domain/outbox-payload.types';
import type { IChannelAdapter } from '@/modules/communications/domain/contracts/channel-adapter';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('CommunicationService.dispatchOutboxMessage (US2 - T010)', () => {
  const originalEnv = process.env.COMMUNICATION_VAULT_KEY;
  const mockAdapter: IChannelAdapter = {
    channelType: 'whatsapp',
    providerType: 'evolution_api',
    dispatch: vi.fn().mockResolvedValue({
      success: true,
      providerMessageId: 'evo_msg_999',
      dispatchedAt: new Date('2026-11-14T10:00:00.000Z'),
    }),
    checkHealth: vi.fn().mockResolvedValue({ isHealthy: true, latencyMs: 50 }),
  };

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    providerAccountRepo.clear();
    communicationMessageRepo.clear();
    vi.clearAllMocks();
    providerAdapterRegistry.registerAdapter(mockAdapter);
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalEnv;
  });

  it('dispatches an existing queued outbox message, invokes adapter, and updates status to dispatched', async () => {
    const account = await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Cairo WhatsApp Evo',
      senderIdentity: '+201277831932',
      unencryptedConfig: {
        baseUrl: 'https://evo.example.com',
        apiKey: 'evo_secret_key',
        instanceName: 'Nutrishift-Main',
      },
      isDefault: true,
    });

    const msgId = '550e8400-e29b-41d4-a716-446655440000';
    await communicationMessageRepo.create({
      id: msgId,
      tenantId: 'clinic_cairo',
      providerAccountId: account.id,
      providerType: 'evolution_api',
      sourceModule: 'assessments',
      recipientId: 'pat_100',
      channel: 'whatsapp',
      destination: '+201277831932',
      body: 'Your intake assessment is ready',
      status: 'queued',
    });

    const payload: CommunicationOutboxPayload = {
      messageId: msgId,
      tenantId: 'clinic_cairo',
      channel: 'whatsapp',
      providerAccountId: account.id,
      providerType: 'evolution_api',
      destination: '+201277831932',
      priority: 5,
      dispatchPayload: {
        messageId: msgId,
        tenantId: 'clinic_cairo',
        recipientId: 'pat_100',
        destination: '+201277831932',
        body: 'Your intake assessment is ready',
        idempotencyKey: 'assess:apt-1:form-1:whatsapp:initial',
      },
    };

    const response = await communicationService.dispatchOutboxMessage(payload);

    expect(response.status).toBe('dispatched');
    expect(response.messageId).toBe(msgId);
    expect(mockAdapter.dispatch).toHaveBeenCalledTimes(1);

    const messageInDb = await communicationMessageRepo.findById(msgId);
    expect(messageInDb?.status).toBe('dispatched');
    expect(messageInDb?.provider_message_id).toBe('evo_msg_999');
  });

  it('skips physical adapter dispatch when message is already dispatched (idempotency guard)', async () => {
    const account = await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Cairo WhatsApp Evo',
      senderIdentity: '+201277831932',
      unencryptedConfig: {
        baseUrl: 'https://evo.example.com',
        apiKey: 'evo_secret_key',
        instanceName: 'Nutrishift-Main',
      },
      isDefault: true,
    });

    const msgId = '550e8400-e29b-41d4-a716-446655440001';
    await communicationMessageRepo.create({
      id: msgId,
      tenantId: 'clinic_cairo',
      providerAccountId: account.id,
      providerType: 'evolution_api',
      sourceModule: 'assessments',
      recipientId: 'pat_100',
      channel: 'whatsapp',
      destination: '+201277831932',
      body: 'Your intake assessment is ready',
      status: 'dispatched',
    });

    const payload: CommunicationOutboxPayload = {
      messageId: msgId,
      tenantId: 'clinic_cairo',
      channel: 'whatsapp',
      providerAccountId: account.id,
      providerType: 'evolution_api',
      destination: '+201277831932',
      priority: 5,
      dispatchPayload: {
        messageId: msgId,
        tenantId: 'clinic_cairo',
        recipientId: 'pat_100',
        destination: '+201277831932',
        body: 'Your intake assessment is ready',
        idempotencyKey: 'assess:apt-1:form-1:whatsapp:initial',
      },
    };

    const response = await communicationService.dispatchOutboxMessage(payload);

    expect(response.status).toBe('dispatched');
    expect(response.messageId).toBe(msgId);
    expect(mockAdapter.dispatch).not.toHaveBeenCalled();
  });

  it('fails loud when message does not exist in communication_messages', async () => {
    const payload: CommunicationOutboxPayload = {
      messageId: '550e8400-e29b-41d4-a716-446655440099',
      tenantId: 'clinic_cairo',
      channel: 'whatsapp',
      providerAccountId: 'prov-fake',
      providerType: 'evolution_api',
      destination: '+201277831932',
      priority: 5,
      dispatchPayload: {
        messageId: '550e8400-e29b-41d4-a716-446655440099',
        tenantId: 'clinic_cairo',
        recipientId: 'pat_100',
        destination: '+201277831932',
        body: 'Hello',
        idempotencyKey: 'idem-test',
      },
    };

    await expect(communicationService.dispatchOutboxMessage(payload)).rejects.toThrow(
      /record not found in communication_messages/
    );
  });

  it('updates message status to failed and rethrows on adapter error', async () => {
    (mockAdapter.dispatch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error('Evolution API network timeout (504)')
    );

    const account = await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Cairo WhatsApp Evo',
      senderIdentity: '+201277831932',
      unencryptedConfig: {
        baseUrl: 'https://evo.example.com',
        apiKey: 'evo_secret_key',
        instanceName: 'Nutrishift-Main',
      },
      isDefault: true,
    });

    const msgId = '550e8400-e29b-41d4-a716-446655440003';
    await communicationMessageRepo.create({
      id: msgId,
      tenantId: 'clinic_cairo',
      providerAccountId: account.id,
      providerType: 'evolution_api',
      sourceModule: 'assessments',
      recipientId: 'pat_100',
      channel: 'whatsapp',
      destination: '+201277831932',
      body: 'Your intake assessment is ready',
      status: 'queued',
    });

    const payload: CommunicationOutboxPayload = {
      messageId: msgId,
      tenantId: 'clinic_cairo',
      channel: 'whatsapp',
      providerAccountId: account.id,
      providerType: 'evolution_api',
      destination: '+201277831932',
      priority: 5,
      dispatchPayload: {
        messageId: msgId,
        tenantId: 'clinic_cairo',
        recipientId: 'pat_100',
        destination: '+201277831932',
        body: 'Your intake assessment is ready',
        idempotencyKey: 'assess:apt-1:form-1:whatsapp:initial',
      },
    };

    await expect(communicationService.dispatchOutboxMessage(payload)).rejects.toThrow(
      /Outbox Dispatch Failed/
    );

    const messageInDb = await communicationMessageRepo.findById(msgId);
    expect(messageInDb?.status).toBe('failed');
    expect(messageInDb?.error_message).toContain('Evolution API network timeout (504)');
  });
});
