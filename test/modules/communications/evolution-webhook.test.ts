import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/webhooks/communications/evolution_api/route';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';

describe('Evolution API Webhook Ingestion (US3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    communicationMessageRepo.clear();
    providerAccountRepo.clear();
    delete process.env.EVOLUTION_API_KEY;
    delete process.env.EVOLUTION_WEBHOOK_SECRET;
    process.env.COMMUNICATION_VAULT_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  });

  it('returns 503 when neither EVOLUTION_WEBHOOK_SECRET nor EVOLUTION_API_KEY nor Vault secret is configured', async () => {
    const req = new NextRequest('http://localhost:3000/api/webhooks/communications/evolution_api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'messages.upsert' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it('rejects unauthorized callback missing or wrong apikey', async () => {
    process.env.EVOLUTION_WEBHOOK_SECRET = 'test_evolution_key_123';

    const wrongReq = new NextRequest('http://localhost:3000/api/webhooks/communications/evolution_api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: 'wrong_key' },
      body: JSON.stringify({ event: 'messages.upsert' }),
    });
    expect((await POST(wrongReq)).status).toBe(401);

    const missingReq = new NextRequest('http://localhost:3000/api/webhooks/communications/evolution_api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'messages.upsert' }),
    });
    expect((await POST(missingReq)).status).toBe(401);
  });

  it('processes message status update (MESSAGES_UPDATE)', async () => {
    process.env.EVOLUTION_API_KEY = 'test_evolution_key_123';

    const original = await communicationMessageRepo.create({
      tenantId: 'clinic_giza',
      sourceModule: 'appointments',
      recipientId: '+201011112222',
      destination: '+201011112222',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      status: 'queued',
      providerMessageId: 'evo_msg_999',
    });

    const payload = {
      event: 'messages.update',
      instance: 'clinic_giza_wa',
      data: [
        {
          key: { id: 'evo_msg_999' },
          update: { status: 'DELIVERY_ACK' },
        },
      ],
    };

    const req = new NextRequest('http://localhost:3000/api/webhooks/communications/evolution_api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: 'test_evolution_key_123' },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const updated = await communicationMessageRepo.findById(original.id);
    expect(updated?.status).toBe('delivered');
  });

  it('returns 422 when inbound Evolution instance does not match any active tenant account', async () => {
    process.env.EVOLUTION_WEBHOOK_SECRET = 'test_evolution_key_123';

    const payload = {
      event: 'messages.upsert',
      instance: 'unregistered_instance',
      data: {
        key: {
          remoteJid: '201012345678@s.whatsapp.net',
          fromMe: false,
          id: 'evo_unknown_tenant_1',
        },
        message: { conversation: 'Hello' },
        messageTimestamp: 1700000000,
      },
    };

    const req = new NextRequest('http://localhost:3000/api/webhooks/communications/evolution_api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: 'test_evolution_key_123' },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    expect(res.status).toBe(422);
    const data = await res.json();
    expect(data.code).toBe('TENANT_UNRESOLVED');
  });

  it('processes inbound message with Vault account secret, publishes SSE, and suppresses EC-003 duplicates', async () => {
    const publishSpy = vi.spyOn(notificationSseBroker, 'publish').mockResolvedValue(undefined);

    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      branchId: 'dokki_branch',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Cairo Clinic Evolution',
      senderIdentity: '+201088887777',
      unencryptedConfig: {
        baseUrl: 'https://evo.example.com',
        apiKey: 'evo_vault_api_key',
        instanceName: 'clinic_cairo_wa',
        webhookSecret: 'evo_vault_webhook_secret',
      },
    });

    const payload = {
      event: 'messages.upsert',
      instance: 'clinic_cairo_wa',
      data: {
        key: {
          remoteJid: '201012345678@s.whatsapp.net',
          fromMe: false,
          id: 'evo_inbound_1',
        },
        pushName: 'Ahmed Ali',
        message: {
          conversation: 'أريد تأكيد الحجز',
        },
        messageTimestamp: 1700000000,
      },
    };

    const makeReq = () =>
      new NextRequest('http://localhost:3000/api/webhooks/communications/evolution_api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: 'evo_vault_webhook_secret' },
        body: JSON.stringify(payload),
      });

    const res = await POST(makeReq());
    expect(res.status).toBe(200);

    const records = await communicationMessageRepo.findByRecipient('+201012345678');
    expect(records.length).toBe(1);
    expect(records[0].tenant_id).toBe('clinic_cairo');
    expect(records[0].branch_id).toBe('dokki_branch');
    expect(records[0].body).toBe('أريد تأكيد الحجز');
    expect(records[0].error_message).toBeNull();
    expect(records[0].provider_type).toBe('evolution_api');

    expect(publishSpy).toHaveBeenCalledWith(
      '+201012345678',
      expect.objectContaining({
        type: 'COMMUNICATION_INBOUND_RECEIVED',
        data: expect.objectContaining({
          tenantId: 'clinic_cairo',
          channel: 'whatsapp',
          body: 'أريد تأكيد الحجز',
        }),
      })
    );

    const replayRes = await POST(makeReq());
    expect(replayRes.status).toBe(200);
    expect(await replayRes.json()).toMatchObject({ received: true, duplicate: true });
    expect((await communicationMessageRepo.findByRecipient('+201012345678')).length).toBe(1);
  });
});
