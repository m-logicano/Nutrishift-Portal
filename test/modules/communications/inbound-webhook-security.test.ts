import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/webhooks/communications/[provider]/route';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';

describe('Inbound Webhook Security & Multi-Tenant Attribution (US1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    communicationMessageRepo.clear();
    providerAccountRepo.clear();
    delete process.env.META_APP_SECRET;
    delete process.env.WHATSAPP_APP_SECRET;
    delete process.env.META_WEBHOOK_VERIFY_TOKEN;
    delete process.env.TWILIO_AUTH_TOKEN;
    process.env.COMMUNICATION_VAULT_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  });

  describe('Fail-Closed Rejection (401 / 403 / 503)', () => {
    it('returns 503 when Meta WhatsApp app secret is not configured in env or Vault', async () => {
      const payload = JSON.stringify({
        entry: [{ changes: [{ value: { messages: [{ from: '201011112222', id: 'wamid_unconfigured', timestamp: '1700000000', text: { body: 'Hello' } }] } }] }],
      });

      const req = new NextRequest('http://localhost:3000/api/webhooks/communications/meta_whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });

      const res = await POST(req, {
        params: Promise.resolve({ provider: 'meta_whatsapp' }),
      });

      expect(res.status).toBe(503);
      const data = await res.json();
      expect(data.error).toContain('Service Unavailable');
    });

    it('returns 503 on GET challenge when META_WEBHOOK_VERIFY_TOKEN is unconfigured, 403 on mismatch, and 200 on match', async () => {
      const baseUrl =
        'http://localhost:3000/api/webhooks/communications/meta_whatsapp?hub.mode=subscribe&hub.challenge=challenge_xyz';

      const unconfiguredRes = await GET(new NextRequest(`${baseUrl}&hub.verify_token=any_token`), {
        params: Promise.resolve({ provider: 'meta_whatsapp' }),
      });
      expect(unconfiguredRes.status).toBe(503);

      process.env.META_WEBHOOK_VERIFY_TOKEN = 'secure_verify_token_123';

      const mismatchRes = await GET(new NextRequest(`${baseUrl}&hub.verify_token=wrong_token`), {
        params: Promise.resolve({ provider: 'meta_whatsapp' }),
      });
      expect(mismatchRes.status).toBe(403);

      const validRes = await GET(
        new NextRequest(`${baseUrl}&hub.verify_token=secure_verify_token_123`),
        { params: Promise.resolve({ provider: 'meta_whatsapp' }) }
      );
      expect(validRes.status).toBe(200);
      expect(await validRes.text()).toBe('challenge_xyz');
    });

    it('returns 401 when Meta WhatsApp signature header is missing', async () => {
      process.env.META_APP_SECRET = 'super_secret_meta_key';

      const req = new NextRequest('http://localhost:3000/api/webhooks/communications/meta_whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entry: [] }),
      });

      const res = await POST(req, {
        params: Promise.resolve({ provider: 'meta_whatsapp' }),
      });

      expect(res.status).toBe(401);
    });
    it('returns 401 when Meta WhatsApp signature does not match secret', async () => {
      process.env.META_APP_SECRET = 'super_secret_meta_key';

      const payload = JSON.stringify({
        entry: [{ changes: [{ value: { messages: [{ from: '201011112222', id: 'wamid_1', timestamp: '1700000000', text: { body: 'Hello' } }] } }] }],
      });

      const req = new NextRequest('http://localhost:3000/api/webhooks/communications/meta_whatsapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': 'sha256=invalid_forged_hash',
        },
        body: payload,
      });

      const res = await POST(req, {
        params: Promise.resolve({ provider: 'meta_whatsapp' }),
      });

      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toContain('Unauthorized');
    });

    it('returns 403 when Twilio signature does not match auth token', async () => {
      process.env.TWILIO_AUTH_TOKEN = 'secret_twilio_token';

      const formData = new URLSearchParams({
        MessageSid: 'SM_forged',
        From: '+201011112222',
        Body: 'Forged reply',
      });

      const req = new NextRequest('http://localhost:3000/api/webhooks/communications/twilio_sms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'x-twilio-signature': 'invalid_signature_base64',
        },
        body: formData.toString(),
      });

      const res = await POST(req, {
        params: Promise.resolve({ provider: 'twilio_sms' }),
      });

      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.error).toContain('Forbidden');
    });
  });

  describe('Dynamic Multi-Tenant Attribution', () => {
    it('dynamically attributes inbound WhatsApp message to tenant registered to receiving phone number', async () => {
      const secret = 'valid_meta_secret_999';
      process.env.META_APP_SECRET = secret;

      // Register clinic A's WhatsApp account
      await providerAccountRepo.saveAccount({
        tenantId: 'clinic_cairo',
        branchId: 'maadi_branch',
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        accountName: 'Cairo Clinic WhatsApp',
        senderIdentity: '+201099990000',
        unencryptedConfig: {
          phoneNumberId: 'phone_123',
          wabaId: 'waba_123',
          accessToken: 'token_123',
        },
      });

      const payload = JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  metadata: { display_phone_number: '+201099990000' },
                  messages: [
                    {
                      from: '201022223333',
                      id: 'wamid_cairo_1',
                      timestamp: '1700000000',
                      text: { body: 'مساء الخير، موعدي غداً' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      const hmac = crypto.createHmac('sha256', secret).update(payload).digest('hex');

      const req = new NextRequest('http://localhost:3000/api/webhooks/communications/meta_whatsapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': `sha256=${hmac}`,
        },
        body: payload,
      });

      const res = await POST(req, {
        params: Promise.resolve({ provider: 'meta_whatsapp' }),
      });

      expect(res.status).toBe(200);

      // Verify message was assigned explicitly to clinic_cairo without dual-writing error_message
      const messages = await communicationMessageRepo.findByRecipient('+201022223333');
      expect(messages.length).toBe(1);
      expect(messages[0].tenant_id).toBe('clinic_cairo');
      expect(messages[0].branch_id).toBe('maadi_branch');
      expect(messages[0].body).toBe('مساء الخير، موعدي غداً');
      expect(messages[0].error_message).toBeNull();
    });

    it('returns 422 when inbound message tenant cannot be resolved', async () => {
      const secret = 'valid_meta_secret_unresolved';
      process.env.META_APP_SECRET = secret;

      const payload = JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  metadata: { display_phone_number: '+201099998888' },
                  messages: [
                    {
                      from: '201077778888',
                      id: 'wamid_unresolved_1',
                      timestamp: '1700000050',
                      text: { body: 'Unknown clinic test' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      const hmac = crypto.createHmac('sha256', secret).update(payload).digest('hex');
      const req = new NextRequest('http://localhost:3000/api/webhooks/communications/meta_whatsapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': `sha256=${hmac}`,
        },
        body: payload,
      });

      const res = await POST(req, {
        params: Promise.resolve({ provider: 'meta_whatsapp' }),
      });

      expect(res.status).toBe(422);
      const data = await res.json();
      expect(data.code).toBe('TENANT_UNRESOLVED');
    });

    it('suppresses duplicate provider_message_id replays under EC-003 idempotency', async () => {
      const secret = 'valid_meta_secret_dup';
      process.env.META_APP_SECRET = secret;

      await providerAccountRepo.saveAccount({
        tenantId: 'clinic_giza',
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        accountName: 'Giza WhatsApp',
        senderIdentity: '+201099997777',
        unencryptedConfig: {
          phoneNumberId: 'phone_giza',
          wabaId: 'waba_giza',
          accessToken: 'token_giza',
        },
      });

      const payload = JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  metadata: { display_phone_number: '+201099997777' },
                  messages: [
                    {
                      from: '201055556666',
                      id: 'wamid_dup_1',
                      timestamp: '1700000090',
                      text: { body: 'First delivery' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      const hmac = crypto.createHmac('sha256', secret).update(payload).digest('hex');
      const headers = {
        'Content-Type': 'application/json',
        'x-hub-signature-256': `sha256=${hmac}`,
      };

      const firstRes = await POST(
        new NextRequest('http://localhost:3000/api/webhooks/communications/meta_whatsapp', {
          method: 'POST',
          headers,
          body: payload,
        }),
        { params: Promise.resolve({ provider: 'meta_whatsapp' }) }
      );
      expect(firstRes.status).toBe(200);

      const secondRes = await POST(
        new NextRequest('http://localhost:3000/api/webhooks/communications/meta_whatsapp', {
          method: 'POST',
          headers,
          body: payload,
        }),
        { params: Promise.resolve({ provider: 'meta_whatsapp' }) }
      );
      expect(secondRes.status).toBe(200);
      const secondData = await secondRes.json();
      expect(secondData).toMatchObject({ received: true, duplicate: true });

      const stored = await communicationMessageRepo.findByRecipient('+201055556666');
      expect(stored.length).toBe(1);
    });

    it('dynamically attributes delivery receipt to originating message tenant', async () => {
      const secret = 'valid_meta_secret_receipt';
      process.env.META_APP_SECRET = secret;

      // 1. Outbound message created for Alexandria clinic
      const original = await communicationMessageRepo.create({
        tenantId: 'clinic_alex',
        branchId: 'smouha_branch',
        sourceModule: 'appointments',
        recipientId: '+201033334444',
        destination: '+201033334444',
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        status: 'queued',
        providerMessageId: 'wamid_alex_receipt_1',
      });

      const payload = JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  statuses: [
                    {
                      id: 'wamid_alex_receipt_1',
                      status: 'delivered',
                      timestamp: '1700000100',
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      const hmac = crypto.createHmac('sha256', secret).update(payload).digest('hex');

      const req = new NextRequest('http://localhost:3000/api/webhooks/communications/meta_whatsapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': `sha256=${hmac}`,
        },
        body: payload,
      });

      const res = await POST(req, {
        params: Promise.resolve({ provider: 'meta_whatsapp' }),
      });

      expect(res.status).toBe(200);

      const updated = await communicationMessageRepo.findById(original.id);
      expect(updated?.status).toBe('delivered');
      expect(updated?.tenant_id).toBe('clinic_alex');
      expect(updated?.branch_id).toBe('smouha_branch');
    });
  });
});
