import crypto from 'crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({ userId: 'dr_ahmed', email: 'dr_ahmed@nutrishift.com' }),
}));

vi.mock('@/modules/auth/application/permission-engine', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/config/communications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/communications')>();
  return {
    ...actual,
    getRequiredDefaultTenantId: () => 'clinic_main',
  };
});

import {
  getConversationsAction,
  getConversationThreadAction,
  sendChatMessageAction,
} from '@/actions/communications';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { communicationService } from '@/modules/communications/application/communication.service';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';
import { POST } from '@/app/api/webhooks/communications/[provider]/route';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function signMetaPayload(rawBody: string, secret: string): string {
  return `sha256=${crypto.createHmac('sha256', secret).update(rawBody, 'utf-8').digest('hex')}`;
}

function signTwilioParams(url: string, params: Record<string, string>, authToken: string): string {
  const sortedKeys = Object.keys(params).sort();
  let data = url;
  for (const key of sortedKeys) {
    data += key + params[key];
  }
  return crypto.createHmac('sha1', authToken).update(data, 'utf-8').digest('base64');
}

describe('Two-Way Doctor-Patient Chat UI & Webhook Ingestion (Phase 12 / Priority 3)', () => {
  const originalVaultKey = process.env.COMMUNICATION_VAULT_KEY;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    communicationMessageRepo.clear();
    providerAccountRepo.clear();
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalVaultKey;
  });

  describe('getConversationsAction()', () => {
    it('aggregates messages by patient, computes unread counts, and sorts by latest activity', async () => {
      // 1. Inbound unread from Patient A
      await communicationMessageRepo.create({
        tenantId: 'clinic_main',
        sourceModule: 'chat',
        direction: 'inbound',
        recipientId: '+201001112233',
        destination: '+201001112233',
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        status: 'delivered',
        body: 'مساء الخير دكتور، هل يمكن تغيير موعد الدايت؟',
        errorMessage: null,
        dispatchedAt: '2026-11-05 10:00:00',
      });

      // 2. Outbound from Doctor to Patient A
      await communicationMessageRepo.create({
        tenantId: 'clinic_main',
        sourceModule: 'chat',
        recipientId: '+201001112233',
        destination: '+201001112233',
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        status: 'read',
        errorMessage: null,
        dispatchedAt: '2026-11-05 10:05:00',
      });

      // 3. Inbound unread from Patient B (later timestamp)
      await communicationMessageRepo.create({
        tenantId: 'clinic_main',
        sourceModule: 'chat',
        direction: 'inbound',
        recipientId: '+201099887766',
        destination: '+201099887766',
        channel: 'sms',
        providerType: 'twilio_sms',
        status: 'delivered',
        body: 'تم استلام كود الحجز شكراً',
        errorMessage: null,
        dispatchedAt: '2026-11-05 11:30:00',
      });

      const conversations = await getConversationsAction('clinic_main');

      expect(conversations.length).toBe(2);
      // Patient B has later message, should appear first
      expect(conversations[0].patientId).toBe('+201099887766');
      expect(conversations[0].channel).toBe('sms');
      expect(conversations[0].unreadCount).toBe(1);
      expect(conversations[0].lastMessage).toBe('تم استلام كود الحجز شكراً');

      // Patient A
      expect(conversations[1].patientId).toBe('+201001112233');
      expect(conversations[1].channel).toBe('whatsapp');
      expect(conversations[1].unreadCount).toBe(1);
    });
  });

  describe('getConversationThreadAction()', () => {
    it('retrieves chronological chat thread distinguishing patient replies from clinic staff replies', async () => {
      const patientId = '+201012345678';

      // 1. Staff reply
      await communicationMessageRepo.create({
        tenantId: 'clinic_main',
        sourceModule: 'chat',
        recipientId: patientId,
        destination: patientId,
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        status: 'delivered',
        errorMessage: null,
        dispatchedAt: '2026-11-05 08:00:00',
      });

      // 2. Patient reply (incoming text stored in body column)
      await communicationMessageRepo.create({
        tenantId: 'clinic_main',
        sourceModule: 'chat',
        direction: 'inbound',
        recipientId: patientId,
        destination: patientId,
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        status: 'delivered',
        body: 'أهلاً دكتور، ما هو بديل الشوفان في وجبة الإفطار؟',
        errorMessage: null,
        dispatchedAt: '2026-11-05 08:15:00',
      });

      const thread = await getConversationThreadAction('clinic_main', patientId);

      expect(thread.length).toBe(2);
      // First message: doctor outbound
      expect(thread[0].sender).toBe('doctor');
      expect(thread[0].channel).toBe('whatsapp');

      // Second message: patient inbound
      expect(thread[1].sender).toBe('patient');
      expect(thread[1].text).toBe('أهلاً دكتور، ما هو بديل الشوفان في وجبة الإفطار؟');
    });
  });

  describe('sendChatMessageAction()', () => {
    it('dispatches outbound reply via communicationService with urgent priority', async () => {
      const sendSpy = vi.spyOn(communicationService, 'sendMessage').mockResolvedValueOnce({
        messageId: 'msg_chat_123',
        status: 'dispatched',
        dispatchedAt: new Date('2026-11-05T09:00:00.000Z'),
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        providerAccountId: 'acc_123',
      });

      const response = await sendChatMessageAction({
        tenantId: 'clinic_main',
        patientId: 'patient_456',
        destination: '+201011122233',
        channel: 'whatsapp',
        text: 'يمكنك استبدال الشوفان بـ 3 ملاعق بليلة خالية من السكر.',
        authorUserId: 'dr_ahmed',
      });

      expect(response.success).toBe(true);
      expect(response.messageId).toBe('msg_chat_123');
      expect(response.status).toBe('dispatched');

      expect(sendSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'clinic_main',
          sourceModule: 'chat',
          recipientId: 'patient_456',
          channel: 'whatsapp',
          destination: '+201011122233',
          body: 'يمكنك استبدال الشوفان بـ 3 ملاعق بليلة خالية من السكر.',
          priority: 1,
          authorUserId: 'dr_ahmed',
        })
      );
    });

    it('fails loudly if required fields are missing', async () => {
      await expect(
        sendChatMessageAction({
          tenantId: '',
          patientId: '',
          destination: '',
          channel: 'invalid_channel',
          text: '',
        })
      ).rejects.toThrow();
    });
  });

  describe('Inbound Webhook ➔ SSE Real-time Live Bridge', () => {
    it('ingests Meta WhatsApp incoming patient message, saves audit record, and broadcasts SSE event', async () => {
      const publishSpy = vi.spyOn(notificationSseBroker, 'publish').mockResolvedValue(undefined);
      const appSecret = 'meta_chat_app_secret_123';

      await providerAccountRepo.saveAccount({
        tenantId: 'clinic_main',
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        accountName: 'Main Clinic Meta WhatsApp',
        senderIdentity: '201000000001',
        unencryptedConfig: {
          phoneNumberId: 'phone_id_main_1',
          wabaId: 'waba_main_1',
          accessToken: 'EAAB_test_token_123',
          appSecret,
        },
        isDefault: true,
      });

      const metaWebhookPayload = {
        entry: [
          {
            changes: [
              {
                value: {
                  metadata: {
                    display_phone_number: '201000000001',
                    phone_number_id: 'phone_id_main_1',
                  },
                  contacts: [{ profile: { name: 'Sara Mahmoud' }, wa_id: '201055544433' }],
                  messages: [
                    {
                      from: '201055544433',
                      id: 'wamid.HBgLMjAxMDU1NTQ0NDMzFQIAEhgWM0VCME',
                      timestamp: '1762333200', // Epoch seconds
                      type: 'text',
                      text: { body: 'السلام عليكم دكتور، وزني نزل 2 كيلو هذا الأسبوع!' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      };

      const rawBody = JSON.stringify(metaWebhookPayload);
      const req = new NextRequest('http://localhost:3000/api/webhooks/communications/meta_whatsapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signMetaPayload(rawBody, appSecret),
        },
        body: rawBody,
      });

      const res = await POST(req, {
        params: Promise.resolve({ provider: 'meta_whatsapp' }),
      });

      expect(res.status).toBe(200);

      // Verify audit record was created
      const records = await communicationMessageRepo.findByRecipient('+201055544433');
      expect(records.length).toBe(1);
      expect(records[0].source_module).toBe('chat');
      expect(records[0].body).toBe('السلام عليكم دكتور، وزني نزل 2 كيلو هذا الأسبوع!');
      expect(records[0].error_message).toBeNull();

      // Verify SSE event was published
      expect(publishSpy).toHaveBeenCalledWith(
        '+201055544433',
        expect.objectContaining({
          type: 'COMMUNICATION_INBOUND_RECEIVED',
          data: expect.objectContaining({
            patientId: '+201055544433',
            patientName: 'Sara Mahmoud',
            body: 'السلام عليكم دكتور، وزني نزل 2 كيلو هذا الأسبوع!',
            channel: 'whatsapp',
          }),
        })
      );
    });

    it('ingests Twilio SMS/WhatsApp reply and triggers real-time broadcast', async () => {
      const publishSpy = vi.spyOn(notificationSseBroker, 'publish').mockResolvedValue(undefined);
      const authToken = 'twilio_chat_auth_token_123456';

      await providerAccountRepo.saveAccount({
        tenantId: 'clinic_main',
        channel: 'whatsapp',
        providerType: 'twilio_whatsapp',
        accountName: 'Main Clinic Twilio WhatsApp',
        senderIdentity: '+201000000002',
        unencryptedConfig: {
          accountSid: 'ACtest_chat_sid_123456',
          authToken,
          fromNumber: '+201000000002',
        },
        isDefault: true,
      });

      const webhookUrl = 'http://localhost:3000/api/webhooks/communications/twilio_whatsapp';
      const params: Record<string, string> = {
        MessageSid: 'SM_test_twilio_123',
        From: 'whatsapp:+201099988877',
        To: 'whatsapp:+201000000002',
        Body: 'شكراً جزيلاً يا دكتور',
      };
      const formBody = new URLSearchParams(params).toString();
      const signature = signTwilioParams(webhookUrl, params, authToken);

      const req = new NextRequest(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'x-twilio-signature': signature,
        },
        body: formBody,
      });

      const res = await POST(req, {
        params: Promise.resolve({ provider: 'twilio_whatsapp' }),
      });

      expect(res.status).toBe(200);

      const records = await communicationMessageRepo.findByRecipient('+201099988877');
      expect(records.length).toBe(1);
      expect(records[0].body).toBe('شكراً جزيلاً يا دكتور');
      expect(records[0].error_message).toBeNull();

      expect(publishSpy).toHaveBeenCalledWith(
        '+201099988877',
        expect.objectContaining({
          type: 'COMMUNICATION_INBOUND_RECEIVED',
          data: expect.objectContaining({
            patientId: '+201099988877',
            body: 'شكراً جزيلاً يا دكتور',
            channel: 'whatsapp',
          }),
        })
      );
    });
  });
});
