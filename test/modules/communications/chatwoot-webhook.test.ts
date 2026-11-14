import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/webhooks/communications/chatwoot/route';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';

describe('Chatwoot Webhook Ingestion & Fail-Closed Auth (US3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    communicationMessageRepo.clear();
    providerAccountRepo.clear();
    delete process.env.CHATWOOT_WEBHOOK_SECRET;
    process.env.COMMUNICATION_VAULT_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  });

  it('returns 503 when Chatwoot webhook secret is not configured in Vault or env', async () => {
    const req = new NextRequest('http://localhost:3000/api/webhooks/communications/chatwoot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'message_created', message_type: 'incoming' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it('rejects missing or forged Chatwoot HMAC signatures with 401', async () => {
    process.env.CHATWOOT_WEBHOOK_SECRET = 'chatwoot_env_secret_1';
    const rawBody = JSON.stringify({ event: 'message_created', message_type: 'incoming', id: 700 });

    const missingRes = await POST(
      new NextRequest('http://localhost:3000/api/webhooks/communications/chatwoot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: rawBody,
      })
    );
    expect(missingRes.status).toBe(401);

    const forgedRes = await POST(
      new NextRequest('http://localhost:3000/api/webhooks/communications/chatwoot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-chatwoot-signature': 'sha256=deadbeef',
        },
        body: rawBody,
      })
    );
    expect(forgedRes.status).toBe(401);
  });

  it('returns 422 TENANT_UNRESOLVED when signed payload does not match any active account', async () => {
    const secret = 'chatwoot_env_secret_1';
    process.env.CHATWOOT_WEBHOOK_SECRET = secret;
    const rawBody = JSON.stringify({
      event: 'message_created',
      message_type: 'incoming',
      id: 701,
      inbox: { id: 999 },
      content: 'Unattributed inbox',
      sender: { id: 5, phone_number: '+201044445555' },
    });
    const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    const res = await POST(
      new NextRequest('http://localhost:3000/api/webhooks/communications/chatwoot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-chatwoot-signature': `sha256=${sig}`,
        },
        body: rawBody,
      })
    );

    expect(res.status).toBe(422);
    expect((await res.json()).code).toBe('TENANT_UNRESOLVED');
  });

  it('authenticates via Vault webhookSecret, attributes tenant dynamically, publishes SSE, and suppresses EC-003 duplicates', async () => {
    const publishSpy = vi.spyOn(notificationSseBroker, 'publish').mockResolvedValue(undefined);
    const vaultSecret = 'chatwoot_vault_secret_cairo';

    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      branchId: 'zamalek_branch',
      channel: 'whatsapp',
      providerType: 'chatwoot',
      accountName: 'Cairo Chatwoot Inbox',
      senderIdentity: 'chatwoot:1:12',
      unencryptedConfig: {
        baseUrl: 'https://chatwoot.example.com',
        apiAccessToken: 'cw_token_123',
        accountId: 1,
        inboxId: 12,
        webhookSecret: vaultSecret,
      },
    });

    const rawBody = JSON.stringify({
      event: 'message_created',
      message_type: 'incoming',
      id: 88123,
      account: { id: 1 },
      inbox: { id: 12 },
      content: 'أحتاج تعديل الموعد',
      sender: { id: 22, name: 'Sara', phone_number: '+201066667777' },
    });
    const sig = crypto.createHmac('sha256', vaultSecret).update(rawBody).digest('hex');

    const makeReq = () =>
      new NextRequest('http://localhost:3000/api/webhooks/communications/chatwoot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-chatwoot-signature': `sha256=${sig}`,
        },
        body: rawBody,
      });

    const firstRes = await POST(makeReq());
    expect(firstRes.status).toBe(200);

    const records = await communicationMessageRepo.findByRecipient('+201066667777');
    expect(records.length).toBe(1);
    expect(records[0].tenant_id).toBe('clinic_cairo');
    expect(records[0].branch_id).toBe('zamalek_branch');
    expect(records[0].body).toBe('أحتاج تعديل الموعد');
    expect(records[0].error_message).toBeNull();

    expect(publishSpy).toHaveBeenCalledWith(
      '+201066667777',
      expect.objectContaining({
        type: 'COMMUNICATION_INBOUND_RECEIVED',
        data: expect.objectContaining({
          tenantId: 'clinic_cairo',
          body: 'أحتاج تعديل الموعد',
        }),
      })
    );

    const replayRes = await POST(makeReq());
    expect(replayRes.status).toBe(200);
    expect(await replayRes.json()).toMatchObject({ received: true, duplicate: true });
    expect((await communicationMessageRepo.findByRecipient('+201066667777')).length).toBe(1);
  });
});
