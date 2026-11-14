import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { userAccessRepo } from '@/modules/communications/infrastructure/user-access.repo';
import { usageTrackingRepo } from '@/modules/communications/infrastructure/usage-tracking.repo';
import { providerVaultService } from '@/modules/communications/application/provider-vault.service';
import { userAccessService } from '@/modules/communications/application/user-access.service';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Provider Vault 4-Tier Hierarchical Account Resolution & Fail-Closed RBAC', () => {
  const originalEnv = process.env.COMMUNICATION_VAULT_KEY;

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    providerAccountRepo.clear();
    userAccessRepo.clear();
    usageTrackingRepo.clear();
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalEnv;
  });

  it('resolves Doctor BYOK account first when configured (Tier 1) and respects explicit revocation', async () => {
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

    const saraAccount = await providerAccountRepo.saveAccount({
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

    const resolved = await providerVaultService.resolveAccount<{ phoneNumberId: string }>({
      channel: 'whatsapp',
      tenantId: 'clinic_cairo',
      userId: 'doc_sara',
    });

    expect(resolved.tier).toBe('user_byok');
    expect(resolved.senderIdentity).toBe('+201111111111');
    expect(resolved.decryptedConfig.phoneNumberId).toBe('phone_sara_99');

    // Explicit revocation disables even Tier 1 BYOK access fail-closed
    await userAccessService.grantAccess('clinic_cairo', saraAccount.id, 'doc_sara', 'send');
    await userAccessService.revokeAccess('clinic_cairo', saraAccount.id, 'doc_sara');

    await expect(
      providerVaultService.resolveAccount({
        channel: 'whatsapp',
        tenantId: 'clinic_cairo',
        userId: 'doc_sara',
      })
    ).rejects.toThrow(/Authorization denials/);
  });

  it('resolves Branch Override account for system dispatches and enforces user grants when userId is passed (Tier 2)', async () => {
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

    const branchAcc = await providerAccountRepo.saveAccount({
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

    const systemResolved = await providerVaultService.resolveAccount<{ accountSid: string }>({
      channel: 'sms',
      tenantId: 'clinic_cairo',
      branchId: 'branch_maadi',
    });
    expect(systemResolved.tier).toBe('branch_override');
    expect(systemResolved.decryptedConfig.accountSid).toBe('ACmaadioverride123');

    await expect(
      providerVaultService.resolveAccount({
        channel: 'sms',
        tenantId: 'clinic_cairo',
        branchId: 'branch_maadi',
        userId: 'staff_ungranted',
      })
    ).rejects.toThrow(/No active access grant/);

    await userAccessService.grantAccess('clinic_cairo', branchAcc.id, 'staff_granted', 'send', 20, 200);
    const staffResolved = await providerVaultService.resolveAccount<{ accountSid: string }>({
      channel: 'sms',
      tenantId: 'clinic_cairo',
      branchId: 'branch_maadi',
      userId: 'staff_granted',
    });
    expect(staffResolved.tier).toBe('branch_override');
  });

  it('enforces fail-closed access grants and monthly quotas on Tier 3 Tenant Shared and Tier 4 Platform Default accounts', async () => {
    const clinicAcc = await providerAccountRepo.saveAccount({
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

    const platformEmailAcc = await providerAccountRepo.saveAccount({
      tenantId: null,
      userId: null,
      channel: 'email',
      providerType: 'smtp',
      accountName: 'Platform SMTP',
      senderIdentity: 'no-reply@nutri-shift.com',
      unencryptedConfig: {
        host: 'mail.nutri-shift.com',
        port: 465,
        secure: true,
        auth: { user: 'no-reply@nutri-shift.com', pass: 'secret' },
        fromEmail: 'no-reply@nutri-shift.com',
        fromName: 'Nutrishift Mail',
      },
      isDefault: true,
      priority: 10,
    });

    // Without userId (automated system notification), Tier 4 resolves cleanly
    const autoEmail = await providerVaultService.resolveAccount<{ host: string }>({
      channel: 'email',
      tenantId: 'new_tenant',
    });
    expect(autoEmail.tier).toBe('system_default');

    // Doctor without grant CANNOT dispatch on Tier 3 or Tier 4
    await expect(
      providerVaultService.resolveAccount({
        channel: 'sms',
        tenantId: 'clinic_cairo',
        userId: 'doc_ahmed',
      })
    ).rejects.toThrow(/No active access grant/);

    await expect(
      providerVaultService.resolveAccount({
        channel: 'email',
        tenantId: 'new_tenant',
        userId: 'random_user',
      })
    ).rejects.toThrow(/No active access grant/);

    // Grant access with monthly_limit = 1 on Tier 3, then exhaust quota
    await userAccessService.grantAccess('clinic_cairo', clinicAcc.id, 'doc_ahmed', 'send', 10, 1);
    const permitted = await providerVaultService.resolveAccount({
      channel: 'sms',
      tenantId: 'clinic_cairo',
      userId: 'doc_ahmed',
    });
    expect(permitted.tier).toBe('tenant_shared');

    await usageTrackingRepo.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: clinicAcc.id,
      userId: 'doc_ahmed',
      channelType: 'sms',
      successful: true,
    });

    await expect(
      providerVaultService.resolveAccount({
        channel: 'sms',
        tenantId: 'clinic_cairo',
        userId: 'doc_ahmed',
      })
    ).rejects.toThrow(/MONTHLY_USER_LIMIT_EXCEEDED/);

    // Explicit grant allows Tier 4 resolution for user
    await userAccessService.grantAccess('new_tenant', platformEmailAcc.id, 'doc_new', 'send');
    const permittedTier4 = await providerVaultService.resolveAccount({
      channel: 'email',
      tenantId: 'new_tenant',
      userId: 'doc_new',
    });
    expect(permittedTier4.tier).toBe('system_default');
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
