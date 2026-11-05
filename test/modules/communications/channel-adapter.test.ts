import { describe, it, expect } from 'vitest';
import { providerAdapterRegistry } from '@/modules/communications/infrastructure/provider-adapter.registry';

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
  });

  it('fails loud when requesting an unregistered provider adapter', () => {
    expect(() =>
      providerAdapterRegistry.getAdapter('sms', 'non_existent_provider')
    ).toThrow(/No registered channel adapter found for channel "sms" and provider "non_existent_provider"/);
  });
});
