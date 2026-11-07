import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { providerVaultService } from '@/modules/communications/application/provider-vault.service';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Provider Vault 3-Tier Hierarchical Account Resolution', () => {
  const originalEnv = process.env.COMMUNICATION_VAULT_KEY;

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    providerAccountRepo.clear();
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalEnv;
  });

  it('resolves Doctor BYOK account first when configured (Tier 1)', async () => {
    // 1. Setup Platform Default
    await providerAccountRepo.saveAccount({
      tenantId: null,
      userId: null,
      channel: 'whatsapp',
      providerType: 'twilio_whatsapp',
      accountName: 'Platform Global Twilio',
      senderIdentity: '+15005550001',
      unencryptedConfig: {
        accountSid: 'ACplatform1234567890',
        authToken: 'platformsecret12345',
        fromNumber: '+15005550001',
      },
      isDefault: true,
      priority: 10,
    });

    // 2. Setup Clinic Shared Account
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      userId: null,
      channel: 'whatsapp',
      providerType: 'meta_whatsapp',
      accountName: 'Cairo Clinic Shared WhatsApp',
      senderIdentity: '+201000000001',
      unencryptedConfig: {
        phoneNumberId: 'phone_clinic_1',
        wabaId: 'waba_clinic_1',
        accessToken: 'token_clinic_1',
      },
      isDefault: true,
      priority: 5,
    });

    // 3. Setup Doctor BYOK Account
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      userId: 'doc_sara',
      channel: 'whatsapp',
      providerType: 'meta_whatsapp',
      accountName: 'Dr. Sara Private WhatsApp',
      senderIdentity: '+201111111111',
      unencryptedConfig: {
        phoneNumberId: 'phone_sara_99',
        wabaId: 'waba_sara_99',
        accessToken: 'token_sara_secret',
      },
      isDefault: true,
      priority: 1,
    });

    // Resolve for Dr. Sara
    const resolved = await providerVaultService.resolveAccount<{ phoneNumberId: string }>({
      channel: 'whatsapp',
      tenantId: 'clinic_cairo',
      userId: 'doc_sara',
    });

    expect(resolved.tier).toBe('user_byok');
    expect(resolved.senderIdentity).toBe('+201111111111');
    expect(resolved.decryptedConfig.phoneNumberId).toBe('phone_sara_99');
  });

  it('resolves Branch Override account when branchId is provided and doctor has no BYOK (Tier 2)', async () => {
    // 1. Setup Tenant Default
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      branchId: null,
      userId: null,
      channel: 'sms',
      providerType: 'twilio_sms',
      accountName: 'Cairo HQ Default SMS',
      senderIdentity: '+201000000001',
      unencryptedConfig: {
        accountSid: 'ACcairodefault123',
        authToken: 'cairodefaultsecret',
        fromNumber: '+201000000001',
      },
      isDefault: true,
      priority: 10,
    });

    // 2. Setup Branch Override for Maadi
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      branchId: 'branch_maadi',
      userId: null,
      channel: 'sms',
      providerType: 'twilio_sms',
      accountName: 'Cairo Maadi Branch SMS',
      senderIdentity: '+201000000099',
      unencryptedConfig: {
        accountSid: 'ACmaadioverride123',
        authToken: 'maadioverridesecret',
        fromNumber: '+201000000099',
      },
      isDefault: false,
      priority: 5,
    });

    // Resolve for branch_maadi with no doctor BYOK
    const resolved = await providerVaultService.resolveAccount<{ accountSid: string }>({
      channel: 'sms',
      tenantId: 'clinic_cairo',
      branchId: 'branch_maadi',
    });

    expect(resolved.tier).toBe('branch_override');
    expect(resolved.senderIdentity).toBe('+201000000099');
    expect(resolved.decryptedConfig.accountSid).toBe('ACmaadioverride123');
  });

  it('falls back to Clinic Shared account when Doctor has no BYOK key (Tier 3)', async () => {
    // Setup Clinic Shared Account
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      userId: null,
      channel: 'sms',
      providerType: 'twilio_sms',
      accountName: 'Cairo Clinic Twilio SMS',
      senderIdentity: '+201000000002',
      unencryptedConfig: {
        accountSid: 'ACclinic1234567890',
        authToken: 'clinicsecret12345',
        fromNumber: '+201000000002',
      },
      isDefault: true,
      priority: 5,
    });

    // Resolve for Dr. Ahmed (who has no BYOK)
    const resolved = await providerVaultService.resolveAccount<{ accountSid: string }>({
      channel: 'sms',
      tenantId: 'clinic_cairo',
      userId: 'doc_ahmed',
    });

    expect(resolved.tier).toBe('tenant_shared');
    expect(resolved.senderIdentity).toBe('+201000000002');
    expect(resolved.decryptedConfig.accountSid).toBe('ACclinic1234567890');
  });

  it('falls back to Platform Default when neither Doctor nor Clinic has an account (Tier 4)', async () => {
    // Setup Platform Default
    await providerAccountRepo.saveAccount({
      tenantId: null,
      userId: null,
      channel: 'email',
      providerType: 'resend',
      accountName: 'Nutrishift Platform Resend',
      senderIdentity: 'notifications@nutrishift.com',
      unencryptedConfig: {
        apiKey: 're_platform_test_key_123',
        fromEmail: 'notifications@nutrishift.com',
        fromName: 'Nutrishift Portal',
      },
      isDefault: true,
      priority: 10,
    });

    // Resolve for an unknown tenant/user
    const resolved = await providerVaultService.resolveAccount<{ apiKey: string }>({
      channel: 'email',
      tenantId: 'new_unknown_tenant',
      userId: 'random_user',
    });

    expect(resolved.tier).toBe('system_default');
    expect(resolved.senderIdentity).toBe('notifications@nutrishift.com');
    expect(resolved.decryptedConfig.apiKey).toBe('re_platform_test_key_123');
  });

  it('fails loud when no provider account exists at any tier', async () => {
    await expect(
      providerVaultService.resolveAccount({
        channel: 'push',
        tenantId: 'clinic_cairo',
        userId: 'doc_sara',
      })
    ).rejects.toThrow(/No active provider account found for channel "push"/);
  });
});
