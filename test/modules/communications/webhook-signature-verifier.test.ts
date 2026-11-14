import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import { MetaWhatsAppWebhookVerifier } from '@/modules/communications/infrastructure/webhook-verifiers/meta-whatsapp.verifier';
import { TwilioWebhookVerifier } from '@/modules/communications/infrastructure/webhook-verifiers/twilio.verifier';
import { TelegramBotWebhookVerifier } from '@/modules/communications/infrastructure/webhook-verifiers/telegram-bot.verifier';
import { ChatwootWebhookVerifier } from '@/modules/communications/infrastructure/webhook-verifiers/chatwoot.verifier';

describe('Webhook Signature Verifiers', () => {
  describe('MetaWhatsAppWebhookVerifier', () => {
    const verifier = new MetaWhatsAppWebhookVerifier();
    const appSecret = 'meta_test_secret_key_12345';
    const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });

    it('should validate valid HMAC-SHA256 signature', async () => {
      const hmac = crypto.createHmac('sha256', appSecret).update(payload).digest('hex');
      const signature = `sha256=${hmac}`;

      const result = await verifier.verify({
        rawBody: payload,
        headers: { 'x-hub-signature-256': signature },
        url: 'https://nutrishift.app/api/webhooks/communications/meta_whatsapp',
        secret: appSecret,
      });

      expect(result.isValid).toBe(true);
      expect(result.reason).toBeUndefined();
    });

    it('should reject tampered payload', async () => {
      const hmac = crypto.createHmac('sha256', appSecret).update(payload).digest('hex');
      const signature = `sha256=${hmac}`;

      const result = await verifier.verify({
        rawBody: payload + 'tampered',
        headers: { 'x-hub-signature-256': signature },
        url: 'https://nutrishift.app/api/webhooks/communications/meta_whatsapp',
        secret: appSecret,
      });

      expect(result.isValid).toBe(false);
      expect(result.reason).toContain('Signature mismatch');
    });

    it('should reject missing signature header', async () => {
      const result = await verifier.verify({
        rawBody: payload,
        headers: {},
        url: 'https://nutrishift.app/api/webhooks/communications/meta_whatsapp',
        secret: appSecret,
      });

      expect(result.isValid).toBe(false);
      expect(result.reason).toContain('Missing x-hub-signature-256 header');
    });

    it('should reject when secret is wrong', async () => {
      const hmac = crypto.createHmac('sha256', 'wrong_secret').update(payload).digest('hex');
      const signature = `sha256=${hmac}`;

      const result = await verifier.verify({
        rawBody: payload,
        headers: { 'x-hub-signature-256': signature },
        url: 'https://nutrishift.app/api/webhooks/communications/meta_whatsapp',
        secret: appSecret,
      });

      expect(result.isValid).toBe(false);
    });
  });

  describe('TwilioWebhookVerifier', () => {
    const verifier = new TwilioWebhookVerifier();
    const authToken = 'twilio_auth_token_secret_xyz';
    const webhookUrl = 'https://nutrishift.app/api/webhooks/communications/twilio_sms';
    const params = {
      MessageSid: 'SM1234567890abcdef',
      From: '+15551234567',
      To: '+201012345678',
      Body: 'Confirmed',
    };

    // Twilio signature calculation:
    // Sort params alphabetically by key, concatenate key+val onto URL, HMAC-SHA1 base64
    function computeTwilioSignature(url: string, postParams: Record<string, string>, token: string): string {
      const sortedKeys = Object.keys(postParams).sort();
      let data = url;
      for (const key of sortedKeys) {
        data += key + postParams[key];
      }
      return crypto.createHmac('sha1', token).update(data, 'utf-8').digest('base64');
    }

    it('should validate valid Twilio signature', async () => {
      const signature = computeTwilioSignature(webhookUrl, params, authToken);
      const urlSearchParams = new URLSearchParams(params).toString();

      const result = await verifier.verify({
        rawBody: urlSearchParams,
        headers: { 'x-twilio-signature': signature },
        url: webhookUrl,
        secret: authToken,
      });

      expect(result.isValid).toBe(true);
    });

    it('should reject tampered Twilio payload', async () => {
      const signature = computeTwilioSignature(webhookUrl, params, authToken);
      const tamperedParams = { ...params, Body: 'Tampered' };
      const urlSearchParams = new URLSearchParams(tamperedParams).toString();

      const result = await verifier.verify({
        rawBody: urlSearchParams,
        headers: { 'x-twilio-signature': signature },
        url: webhookUrl,
        secret: authToken,
      });

      expect(result.isValid).toBe(false);
    });

    it('should reject missing Twilio signature header', async () => {
      const result = await verifier.verify({
        rawBody: new URLSearchParams(params).toString(),
        headers: {},
        url: webhookUrl,
        secret: authToken,
      });

      expect(result.isValid).toBe(false);
      expect(result.reason).toContain('Missing x-twilio-signature header');
    });
  });

  describe('TelegramBotWebhookVerifier', () => {
    const verifier = new TelegramBotWebhookVerifier();
    const secretToken = 'telegram_secret_bot_token_98765';

    it('should validate matching secret token', async () => {
      const result = await verifier.verify({
        rawBody: JSON.stringify({ update_id: 12345 }),
        headers: { 'x-telegram-bot-api-secret-token': secretToken },
        url: 'https://nutrishift.app/api/webhooks/communications/telegram_bot',
        secret: secretToken,
      });

      expect(result.isValid).toBe(true);
    });

    it('should reject mismatched secret token', async () => {
      const result = await verifier.verify({
        rawBody: JSON.stringify({ update_id: 12345 }),
        headers: { 'x-telegram-bot-api-secret-token': 'wrong_token' },
        url: 'https://nutrishift.app/api/webhooks/communications/telegram_bot',
        secret: secretToken,
      });

      expect(result.isValid).toBe(false);
    });

    it('should reject missing secret token header', async () => {
      const result = await verifier.verify({
        rawBody: JSON.stringify({ update_id: 12345 }),
        headers: {},
        url: 'https://nutrishift.app/api/webhooks/communications/telegram_bot',
        secret: secretToken,
      });

      expect(result.isValid).toBe(false);
      expect(result.reason).toContain('Missing x-telegram-bot-api-secret-token header');
    });
  });

  describe('ChatwootWebhookVerifier', () => {
    const verifier = new ChatwootWebhookVerifier();
    const webhookSecret = 'chatwoot_secret_987';
    const payload = JSON.stringify({ event: 'message_created', id: 42 });

    it('should validate valid HMAC-SHA256 x-chatwoot-signature header', async () => {
      const hmac = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');
      const result = await verifier.verify({
        rawBody: payload,
        headers: { 'x-chatwoot-signature': `sha256=${hmac}` },
        url: 'https://nutrishift.app/api/webhooks/communications/chatwoot',
        secret: webhookSecret,
      });

      expect(result.isValid).toBe(true);
    });

    it('should validate matching x-chatwoot-webhook-secret header', async () => {
      const result = await verifier.verify({
        rawBody: payload,
        headers: { 'x-chatwoot-webhook-secret': webhookSecret },
        url: 'https://nutrishift.app/api/webhooks/communications/chatwoot',
        secret: webhookSecret,
      });

      expect(result.isValid).toBe(true);
    });

    it('should reject missing or mismatched signature headers', async () => {
      const missingRes = await verifier.verify({
        rawBody: payload,
        headers: {},
        url: 'https://nutrishift.app/api/webhooks/communications/chatwoot',
        secret: webhookSecret,
      });
      expect(missingRes.isValid).toBe(false);
      expect(missingRes.reason).toContain('Missing');

      const badRes = await verifier.verify({
        rawBody: payload,
        headers: { 'x-chatwoot-signature': 'sha256=bad' },
        url: 'https://nutrishift.app/api/webhooks/communications/chatwoot',
        secret: webhookSecret,
      });
      expect(badRes.isValid).toBe(false);
    });
  });
});
