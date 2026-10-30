import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { dispatchMessage } from '../src/modules/communications/dispatcher';

describe('Communications Dispatcher', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should throw immediately if unsupported channel is requested', async () => {
    await expect(
      dispatchMessage({
        channel: 'telegram' as any,
        to: '+201000000000',
        plainText: 'Test',
      })
    ).rejects.toThrow('Unsupported communication channel');
  });

  it('should throw immediately if configured provider is invalid', async () => {
    process.env.WHATSAPP_PROVIDER = 'unknown_provider' as any;

    await expect(
      dispatchMessage({
        channel: 'whatsapp',
        to: '+201000000000',
        plainText: 'Hello',
      })
    ).rejects.toThrow('Invalid WHATSAPP_PROVIDER configured');
  });

  it('should fail loud and throw if provider credentials are not set (no silent masking)', async () => {
    process.env.WHATSAPP_PROVIDER = 'meta_whatsapp';
    delete process.env.META_WHATSAPP_ACCESS_TOKEN;
    delete process.env.META_WHATSAPP_PHONE_NUMBER_ID;

    await expect(
      dispatchMessage({
        channel: 'whatsapp',
        to: '+201000000000',
        plainText: 'Hello',
      })
    ).rejects.toThrow('Meta WhatsApp Cloud API credentials missing');
  });
});
