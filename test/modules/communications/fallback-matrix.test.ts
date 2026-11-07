import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as Sentry from '@sentry/nextjs';
import { communicationService } from '@/modules/communications/application/communication.service';
import { providerVaultService } from '@/modules/communications/application/provider-vault.service';
import { providerAdapterRegistry } from '@/modules/communications/infrastructure/provider-adapter.registry';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import {
  resolveEscalationPolicy,
} from '@/config/communications';
import type { IChannelAdapter } from '@/modules/communications/domain/contracts/channel-adapter';

vi.mock('@sentry/nextjs', () => ({
  captureMessage: vi.fn(),
  captureException: vi.fn(),
}));

describe('Rule-Governed Non-Silent Fallback Matrix (Phase 14 / Priority 5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    communicationMessageRepo.clear();
  });

  describe('resolveEscalationPolicy()', () => {
    it('resolves whatsapp_to_sms policy for high and standard priority appointment/auth messages', () => {
      const urgentAuthPolicy = resolveEscalationPolicy('whatsapp', 'auth', 1);
      expect(urgentAuthPolicy).not.toBeNull();
      expect(urgentAuthPolicy?.id).toBe('whatsapp_to_sms');
      expect(urgentAuthPolicy?.fallbackChannel).toBe('sms');

      const apptPolicy = resolveEscalationPolicy('whatsapp', 'appointments', 5);
      expect(apptPolicy).not.toBeNull();
      expect(apptPolicy?.id).toBe('whatsapp_to_sms');
    });

    it('rejects escalation for low priority marketing campaigns exceeding maxPriority', () => {
      // Priority 10 exceeds maxPriority 5 of whatsapp_to_sms
      const policy = resolveEscalationPolicy('whatsapp', 'campaigns', 10);
      expect(policy).toBeNull();
    });

    it('rejects escalation for unauthorized source modules', () => {
      const policy = resolveEscalationPolicy('whatsapp', 'unregistered_analytics_module', 1);
      expect(policy).toBeNull();
    });
  });

  describe('CommunicationService Non-Silent Fallback Dispatching', () => {
    it('preserves primary failure, alerts Sentry, and successfully escalates to secondary SMS', async () => {
      // 1. Mock vault resolution:
      // When channel === 'whatsapp', return whatsapp account
      // When channel === 'sms', return twilio sms account
      vi.spyOn(providerVaultService, 'resolveAccount').mockImplementation(async (ctx) => {
        if (ctx.channel === 'whatsapp') {
          return {
            accountId: 'acc_wa_clinic',
            tier: 'tenant_shared',
            channel: 'whatsapp',
            providerType: 'meta_whatsapp',
            senderIdentity: 'Nutrishift Clinic',
            decryptedConfig: { accessToken: 'token', phoneNumberId: 'pid', wabaId: 'wid', apiVersion: 'v21.0' },
          };
        }
        return {
          accountId: 'acc_sms_clinic',
          tier: 'tenant_shared',
          channel: 'sms',
          providerType: 'twilio_sms',
          senderIdentity: '+201099998888',
          decryptedConfig: { accountSid: 'AC_test', authToken: 'auth', fromPhoneNumber: '+201099998888' },
        };
      });

      // 2. Mock Meta WhatsApp adapter to FAIL
      const mockWaAdapter: IChannelAdapter = {
        channelType: 'whatsapp',
        providerType: 'meta_whatsapp',
        dispatch: vi.fn().mockRejectedValue(new Error('Meta API 500: Internal Cloud API Outage')),
        checkHealth: vi.fn().mockResolvedValue({ isHealthy: true, latencyMs: 5 }),
      };

      // 3. Mock Twilio SMS adapter to SUCCEED
      const mockSmsAdapter: IChannelAdapter = {
        channelType: 'sms',
        providerType: 'twilio_sms',
        dispatch: vi.fn().mockResolvedValue({
          success: true,
          providerMessageId: 'SM_fallback_twilio_999',
          dispatchedAt: new Date('2026-11-05T12:00:00Z'),
        }),
        checkHealth: vi.fn().mockResolvedValue({ isHealthy: true, latencyMs: 10 }),
      };

      vi.spyOn(providerAdapterRegistry, 'getAdapter').mockImplementation((channel, providerType) => {
        if (channel === 'whatsapp') return mockWaAdapter;
        if (channel === 'sms') return mockSmsAdapter;
        throw new Error(`Unexpected adapter request: ${channel}:${providerType}`);
      });

      // 4. Send message on WhatsApp
      const result = await communicationService.sendMessage({
        tenantId: 'clinic_main',
        sourceModule: 'appointments',
        recipientId: '+201011223344',
        destination: '+201011223344',
        channel: 'whatsapp',
        body: 'تذكير: موعد كشفك غداً الساعة 4:00 عصراً.',
        priority: 1, // Urgent OTP/appointment
      });

      // Assertions:
      // A. The returned response reflects the fallback delivery
      expect(result.status).toBe('dispatched');
      expect(result.channel).toBe('sms');
      expect(result.providerType).toBe('twilio_sms');
      expect(result.isFallback).toBe(true);
      expect(result.fallbackFromMessageId).toBeDefined();

      // B. Primary failure was NOT swallowed - both messages exist in repository
      const allMessages = await communicationMessageRepo.findByRecipient('+201011223344');
      expect(allMessages.length).toBe(2);

      // Primary WhatsApp message: FAILED
      const primaryMsg = allMessages.find((m) => m.channel === 'whatsapp');
      expect(primaryMsg).toBeDefined();
      expect(primaryMsg?.status).toBe('failed');
      expect(primaryMsg?.error_code).toBe('DISPATCH_ERROR');
      expect(primaryMsg?.error_message).toContain('Meta API 500: Internal Cloud API Outage');

      // Secondary SMS message: DISPATCHED with fallback reason
      const secondaryMsg = allMessages.find((m) => m.channel === 'sms');
      expect(secondaryMsg).toBeDefined();
      expect(secondaryMsg?.status).toBe('dispatched');
      expect(secondaryMsg?.provider_message_id).toBe('SM_fallback_twilio_999');
      expect(secondaryMsg?.error_message).toContain('[FALLBACK] Primary channel "whatsapp" failed');

      // C. Sentry alert fired with level 'warning' and comprehensive forensic tags
      expect(Sentry.captureMessage).toHaveBeenCalledWith(
        expect.stringContaining('[Communications Fallback] Primary channel "whatsapp" failed'),
        expect.objectContaining({
          level: 'warning',
          tags: expect.objectContaining({
            subsystem: 'communications',
            policy: 'whatsapp_to_sms',
            primaryChannel: 'whatsapp',
            fallbackChannel: 'sms',
            tenantId: 'clinic_main',
            sourceModule: 'appointments',
          }),
        })
      );
    });

    it('fails loudly without fallback when allowFallback is explicitly set to false', async () => {
      vi.spyOn(providerVaultService, 'resolveAccount').mockResolvedValueOnce({
        accountId: 'acc_wa_clinic',
        tier: 'tenant_shared',
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        senderIdentity: 'Nutrishift Clinic',
        decryptedConfig: {},
      });

      const mockWaAdapter: IChannelAdapter = {
        channelType: 'whatsapp',
        providerType: 'meta_whatsapp',
        dispatch: vi.fn().mockRejectedValue(new Error('WhatsApp service unavailable')),
        checkHealth: vi.fn().mockResolvedValue({ isHealthy: true, latencyMs: 5 }),
      };

      vi.spyOn(providerAdapterRegistry, 'getAdapter').mockReturnValue(mockWaAdapter);

      await expect(
        communicationService.sendMessage({
          tenantId: 'clinic_main',
          sourceModule: 'appointments',
          recipientId: '+201011223344',
          destination: '+201011223344',
          channel: 'whatsapp',
          body: 'تذكير موعد',
          allowFallback: false, // Opt-out
        })
      ).rejects.toThrow('Communication Dispatch Failed [whatsapp:meta_whatsapp]');

      expect(Sentry.captureMessage).not.toHaveBeenCalled();

      // Only the primary failed record is created
      const allMessages = await communicationMessageRepo.findByRecipient('+201011223344');
      expect(allMessages.length).toBe(1);
      expect(allMessages[0].status).toBe('failed');
    });

    it('fails loudly when both primary AND secondary channels fail (double-failure handling)', async () => {
      vi.spyOn(providerVaultService, 'resolveAccount').mockResolvedValue({
        accountId: 'acc_clinic',
        tier: 'tenant_shared',
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        senderIdentity: 'Clinic',
        decryptedConfig: {},
      });

      // Both adapters fail
      const failingAdapter: IChannelAdapter = {
        channelType: 'whatsapp',
        providerType: 'meta_whatsapp',
        dispatch: vi.fn().mockRejectedValue(new Error('Carrier network error')),
        checkHealth: vi.fn().mockResolvedValue({ isHealthy: false, latencyMs: 5 }),
      };

      vi.spyOn(providerAdapterRegistry, 'getAdapter').mockReturnValue(failingAdapter);

      await expect(
        communicationService.sendMessage({
          tenantId: 'clinic_main',
          sourceModule: 'appointments',
          recipientId: '+201099991111',
          destination: '+201099991111',
          channel: 'whatsapp',
          body: 'رسالة مهمة',
        })
      ).rejects.toThrow('Carrier network error');

      // Both primary and fallback are recorded as failed
      const messages = await communicationMessageRepo.findByRecipient('+201099991111');
      expect(messages.length).toBe(2);
      expect(messages.every((m) => m.status === 'failed')).toBe(true);
    });
  });
});
