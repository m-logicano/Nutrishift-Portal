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
    process.env.DEFAULT_TENANT_ID = 'nutrishift';
    delete process.env.META_WHATSAPP_ACCESS_TOKEN;
    delete process.env.META_WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.META_WHATSAPP_WABA_ID;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_PHONE_NUMBER;
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    delete process.env.RESEND_FROM_NAME;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_SECURE;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.SMTP_FROM_EMAIL;
    delete process.env.SMTP_FROM_NAME;
    delete process.env.EVOLUTION_API_BASE_URL;
    delete process.env.EVOLUTION_API_KEY;
    delete process.env.EVOLUTION_API_INSTANCE;
    delete process.env.EVOLUTION_SENDER_PHONE;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_BOT_USERNAME;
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
    delete process.env.EVOLUTION_API_BASE_URL;
    delete process.env.EVOLUTION_API_KEY;
    delete process.env.EVOLUTION_SENDER_PHONE;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.CHATWOOT_BASE_URL;
    delete process.env.CHATWOOT_API_TOKEN;
    delete process.env.CHATWOOT_ACCOUNT_ID;

    const result = await seedPlatformDefaults();

    expect(result.tenantSeeded.tenantId).toBe('nutrishift');
    expect(result.providersSeeded.length).toBe(0);
    expect(result.providersSkipped.length).toBe(7);
    expect(result.providersSkipped.some((p) => p.providerType === 'meta_whatsapp')).toBe(true);
    expect(result.providersSkipped.some((p) => p.providerType === 'twilio_sms')).toBe(true);
    expect(result.providersSkipped.some((p) => p.providerType === 'resend')).toBe(true);
    expect(result.providersSkipped.some((p) => p.providerType === 'evolution_api')).toBe(true);
    expect(result.providersSkipped.some((p) => p.providerType === 'telegram_bot')).toBe(true);
    expect(result.providersSkipped.some((p) => p.providerType === 'chatwoot')).toBe(true);
  });

  it('seeds default tenant and provider accounts when env vars are present', async () => {
    process.env.META_WHATSAPP_ACCESS_TOKEN = 'test_meta_token';
    process.env.META_WHATSAPP_PHONE_NUMBER_ID = 'test_meta_phone_id';
    process.env.META_WHATSAPP_WABA_ID = 'test_meta_waba_id';
    process.env.TWILIO_ACCOUNT_SID = 'ACtest_twilio_sid_123456';
    process.env.TWILIO_AUTH_TOKEN = 'test_twilio_auth_token';
    process.env.TWILIO_PHONE_NUMBER = '+15550001234';
    process.env.RESEND_API_KEY = 're_test_resend_key_123';
    process.env.RESEND_FROM_EMAIL = 'notifications@example.com';
    process.env.RESEND_FROM_NAME = 'Clinic Team';
    process.env.SMTP_HOST = 'mail.nutri-shift.com';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_SECURE = 'true';
    process.env.SMTP_USER = 'no-reply@nutri-shift.com';
    process.env.SMTP_PASS = 'smtp_secret_123';
    process.env.SMTP_FROM_EMAIL = 'no-reply@nutri-shift.com';
    process.env.SMTP_FROM_NAME = 'Nutrishift';

    const result = await seedPlatformDefaults();

    expect(result.tenantSeeded.tenantId).toBe('nutrishift');
    expect(result.providersSeeded.length).toBe(4);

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

    // Verify SMTP provider encrypted at rest with structured dot-path schema
    const emailAccounts = await providerAccountRepo.findCandidates('email', null, null);
    const smtpPlatform = emailAccounts.find((a) => !a.tenant_id && a.provider_type === 'smtp');
    expect(smtpPlatform).toBeDefined();
    const smtpDecrypted = decryptCredentials<{
      host: string;
      port: number;
      secure: boolean;
      auth: { user: string; pass: string };
      fromEmail: string;
      fromName: string;
    }>(smtpPlatform!.credentials_encrypted, 'system_global');
    expect(smtpDecrypted).toEqual({
      host: 'mail.nutri-shift.com',
      port: 465,
      secure: true,
      auth: {
        user: 'no-reply@nutri-shift.com',
        pass: 'smtp_secret_123',
      },
      fromEmail: 'no-reply@nutri-shift.com',
      fromName: 'Nutrishift',
    });
  });

  it('is strictly idempotent on subsequent executions', async () => {
    process.env.RESEND_API_KEY = 're_test_resend_key_123';
    process.env.RESEND_FROM_EMAIL = 'notifications@example.com';
    process.env.RESEND_FROM_NAME = 'Clinic Team';

    // First run
    const result1 = await seedPlatformDefaults();
    expect(result1.providersSeeded.length).toBe(1);

    // Second run
    const result2 = await seedPlatformDefaults();
    expect(result2.providersSeeded.length).toBe(0);
    const resendSkip = result2.providersSkipped.find((p) => p.providerType === 'resend');
    expect(resendSkip?.reason).toContain('already seeded');
  });

  it('seeds Evolution API and Telegram Bot platform accounts with AES-256-GCM encryption', async () => {
    process.env.EVOLUTION_API_BASE_URL = 'https://evolution.mdibridge.com';
    process.env.EVOLUTION_API_KEY = 'evo_secret_token_123';
    process.env.EVOLUTION_API_INSTANCE = 'nutrishift-main';
    process.env.EVOLUTION_SENDER_PHONE = '201012345678';
    process.env.TELEGRAM_BOT_TOKEN = '123456:TG_BOT_TOKEN_ABC';
    process.env.TELEGRAM_BOT_USERNAME = 'nutrishift_bot';

    const result = await seedPlatformDefaults();

    expect(result.providersSeeded.some((p) => p.providerType === 'evolution_api')).toBe(true);
    expect(result.providersSeeded.some((p) => p.providerType === 'telegram_bot')).toBe(true);

    // Verify Evolution API account in repository
    const waAccounts = await providerAccountRepo.findCandidates('whatsapp', null, null);
    const evoAccount = waAccounts.find((a) => !a.tenant_id && a.provider_type === 'evolution_api');
    expect(evoAccount).toBeDefined();
    expect(evoAccount?.is_default).toBe(true);
    expect(evoAccount?.priority).toBe(1);

    const evoDecrypted = decryptCredentials<{ apiKey: string; instanceName: string }>(
      evoAccount!.credentials_encrypted,
      'system_global'
    );
    expect(evoDecrypted.apiKey).toBe('evo_secret_token_123');
    expect(evoDecrypted.instanceName).toBe('nutrishift-main');

    // Verify Telegram Bot account in repository
    const tgAccounts = await providerAccountRepo.findCandidates('telegram', null, null);
    const tgAccount = tgAccounts.find((a) => !a.tenant_id && a.provider_type === 'telegram_bot');
    expect(tgAccount).toBeDefined();
    expect(tgAccount?.is_default).toBe(true);

    const tgDecrypted = decryptCredentials<{ botToken: string }>(
      tgAccount!.credentials_encrypted,
      'system_global'
    );
    expect(tgDecrypted.botToken).toBe('123456:TG_BOT_TOKEN_ABC');
  });
});
