import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { seedPlatformDefaults } from '@/server/db/seed-platform-defaults';
import { tenantRepository } from '@/modules/tenants/infrastructure/tenant.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { decryptCredentials } from '@/lib/crypto/vault';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Platform Default Seeder (seedPlatformDefaults)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    tenantRepository.clearInMemory?.();
    providerAccountRepo.clear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('skips providers when environment variables are missing', async () => {
    delete process.env.META_WHATSAPP_ACCESS_TOKEN;
    delete process.env.META_WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.RESEND_API_KEY;

    const result = await seedPlatformDefaults();

    expect(result.tenantSeeded.tenantId).toBe('nutrishift');
    expect(result.providersSeeded.length).toBe(0);
    expect(result.providersSkipped.length).toBe(3);
    expect(result.providersSkipped.some((p) => p.providerType === 'meta_whatsapp')).toBe(true);
    expect(result.providersSkipped.some((p) => p.providerType === 'twilio_sms')).toBe(true);
    expect(result.providersSkipped.some((p) => p.providerType === 'resend')).toBe(true);
  });

  it('seeds default tenant and provider accounts when env vars are present', async () => {
    process.env.META_WHATSAPP_ACCESS_TOKEN = 'test_meta_token';
    process.env.META_WHATSAPP_PHONE_NUMBER_ID = 'test_meta_phone_id';
    process.env.META_WHATSAPP_WABA_ID = 'test_meta_waba_id';
    process.env.TWILIO_ACCOUNT_SID = 'ACtest_twilio_sid_123456';
    process.env.TWILIO_AUTH_TOKEN = 'test_twilio_auth_token';
    process.env.RESEND_API_KEY = 're_test_resend_key_123';

    const result = await seedPlatformDefaults();

    expect(result.tenantSeeded.tenantId).toBe('nutrishift');
    expect(result.providersSeeded.length).toBe(3);

    // Verify tenant exists in repo
    const tenant = await tenantRepository.findById('nutrishift');
    expect(tenant).not.toBeNull();
    expect(tenant?.slug).toBe('nutrishift');
    expect(tenant?.backendStrategy).toBe('single_db_company');

    // Verify WhatsApp provider encrypted at rest
    const waAccounts = await providerAccountRepo.findCandidates('whatsapp', null, null);
    const waPlatform = waAccounts.find((a) => !a.tenant_id && a.provider_type === 'meta_whatsapp');
    expect(waPlatform).toBeDefined();
    const waDecrypted = decryptCredentials<{ accessToken: string }>(
      waPlatform!.credentials_encrypted,
      'system_global'
    );
    expect(waDecrypted.accessToken).toBe('test_meta_token');
  });

  it('is strictly idempotent on subsequent executions', async () => {
    process.env.RESEND_API_KEY = 're_test_resend_key_123';

    // First run
    const result1 = await seedPlatformDefaults();
    expect(result1.providersSeeded.length).toBe(1);

    // Second run
    const result2 = await seedPlatformDefaults();
    expect(result2.providersSeeded.length).toBe(0);
    const resendSkip = result2.providersSkipped.find((p) => p.providerType === 'resend');
    expect(resendSkip?.reason).toContain('already seeded');
  });
});
