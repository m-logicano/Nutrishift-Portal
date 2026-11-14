import { describe, it, expect, vi } from 'vitest';
import nodemailer from 'nodemailer';
import { providerAdapterRegistry } from '@/modules/communications/infrastructure/provider-adapter.registry';
import { customSmtpAdapter } from '@/modules/communications/infrastructure/adapters/email.adapter';
import type { SmtpConfig } from '@/modules/communications/domain/provider-account.types';

describe('Channel Adapter Registry & Contract Compliance', () => {
  it('successfully retrieves registered adapters for supported channels', () => {
    const metaWa = providerAdapterRegistry.getAdapter('whatsapp', 'meta_whatsapp');
    expect(metaWa.channelType).toBe('whatsapp');
    expect(metaWa.providerType).toBe('meta_whatsapp');

    const twilioSms = providerAdapterRegistry.getAdapter('sms', 'twilio_sms');
    expect(twilioSms.channelType).toBe('sms');
    expect(twilioSms.providerType).toBe('twilio_sms');

    const resend = providerAdapterRegistry.getAdapter('email', 'resend');
    expect(resend.channelType).toBe('email');
    expect(resend.providerType).toBe('resend');

    const smtp = providerAdapterRegistry.getAdapter('email', 'smtp');
    expect(smtp.channelType).toBe('email');
    expect(smtp.providerType).toBe('smtp');
  });

  it('fails loud when requesting an unregistered provider adapter', () => {
    expect(() =>
      providerAdapterRegistry.getAdapter('sms', 'non_existent_provider')
    ).toThrow(/No registered channel adapter found for channel "sms" and provider "non_existent_provider"/);
  });

  describe('CustomSmtpAdapter', () => {
    const validConfig: SmtpConfig = {
      host: 'smtp.clinic.com',
      port: 587,
      secure: false,
      auth: { user: 'clinic_admin', pass: 'secret_smtp_pass' },
      fromEmail: 'noreply@clinic.com',
      fromName: 'Nutrishift Clinic',
    };

    it('dispatches emails using nodemailer transporter', async () => {
      const sendMailMock = vi.fn().mockResolvedValue({ messageId: '<msg-123@smtp.clinic.com>' });
      vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
        sendMail: sendMailMock,
        verify: vi.fn().mockResolvedValue(true),
      } as unknown as ReturnType<typeof nodemailer.createTransport>);

      const response = await customSmtpAdapter.dispatch(validConfig, {
        messageId: 'msg-001',
        tenantId: 'clinic_test',
        recipientId: 'pat_001',
        idempotencyKey: 'idem-001',
        destination: 'patient@example.com',
        body: '<p>Your meal plan is ready.</p>',
        subject: 'Meal Plan Update',
      });

      expect(response.success).toBe(true);
      expect(response.providerMessageId).toBe('<msg-123@smtp.clinic.com>');
      expect(sendMailMock).toHaveBeenCalledWith({
        from: 'Nutrishift Clinic <noreply@clinic.com>',
        to: 'patient@example.com',
        subject: 'Meal Plan Update',
        html: '<p>Your meal plan is ready.</p>',
        attachments: undefined,
      });
    });

    it('verifies SMTP health successfully via transporter.verify', async () => {
      vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
        verify: vi.fn().mockResolvedValue(true),
      } as unknown as ReturnType<typeof nodemailer.createTransport>);

      const health = await customSmtpAdapter.checkHealth(validConfig);
      expect(health.isHealthy).toBe(true);
      expect(health.message).toBe('SMTP connection verified');
    });

    it('reports unhealthy if transporter.verify throws', async () => {
      vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
        verify: vi.fn().mockRejectedValue(new Error('Connection timed out')),
      } as unknown as ReturnType<typeof nodemailer.createTransport>);

      const health = await customSmtpAdapter.checkHealth(validConfig);
      expect(health.isHealthy).toBe(false);
      expect(health.message).toContain('Connection timed out');
    });
  });
});
