import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { providerVaultService } from '@/modules/communications/application/provider-vault.service';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Multi-Tenant Provider Vault (Multi-Clinic & BYOK Resolution)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    providerAccountRepo.clear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('resolves distinct Evolution API instances for different ERPNext clinics without .env coupling', async () => {
    // 1. Save Clinic A (Nutrishift Main) WhatsApp Account in MariaDB Vault
    await providerAccountRepo.saveAccount({
      tenantId: 'nutrishift-main-clinic',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Main Clinic Line',
      senderIdentity: '201011111111',
      unencryptedConfig: {
        baseUrl: 'https://evolution.mdibridge.com',
        apiKey: 'key_main_clinic_secret',
        instanceName: 'nutrishift-main',
      },
      isDefault: true,
      priority: 1,
    });

    // 2. Save Clinic B (Cairo Branch) WhatsApp Account in MariaDB Vault
    await providerAccountRepo.saveAccount({
      tenantId: 'nutrishift-cairo-branch',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Cairo Branch Line',
      senderIdentity: '201022222222',
      unencryptedConfig: {
        baseUrl: 'https://evolution.mdibridge.com',
        apiKey: 'key_cairo_branch_secret',
        instanceName: 'cairo-branch',
      },
      isDefault: true,
      priority: 1,
    });

    // 3. Resolve for Clinic A
    const resolvedClinicA = await providerVaultService.resolveAccount({
      tenantId: 'nutrishift-main-clinic',
      channel: 'whatsapp',
    });
    expect(resolvedClinicA.providerType).toBe('evolution_api');
    expect(resolvedClinicA.senderIdentity).toBe('201011111111');
    const configA = resolvedClinicA.decryptedConfig as { instanceName: string; apiKey: string };
    expect(configA.instanceName).toBe('nutrishift-main');
    expect(configA.apiKey).toBe('key_main_clinic_secret');

    // 4. Resolve for Clinic B
    const resolvedClinicB = await providerVaultService.resolveAccount({
      tenantId: 'nutrishift-cairo-branch',
      channel: 'whatsapp',
    });
    expect(resolvedClinicB.providerType).toBe('evolution_api');
    expect(resolvedClinicB.senderIdentity).toBe('201022222222');
    const configB = resolvedClinicB.decryptedConfig as { instanceName: string; apiKey: string };
    expect(configB.instanceName).toBe('cairo-branch');
    expect(configB.apiKey).toBe('key_cairo_branch_secret');
  });

  it('resolves Tier 1 Doctor BYOK line ahead of clinic default account', async () => {
    const tenantId = 'nutrishift';
    const doctorUserId = 'doctor-sarah-uuid-777';

    // Clinic Default Account
    await providerAccountRepo.saveAccount({
      tenantId,
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Clinic Official WhatsApp',
      senderIdentity: '201000000000',
      unencryptedConfig: {
        baseUrl: 'https://evolution.mdibridge.com',
        apiKey: 'clinic_shared_key',
        instanceName: 'clinic-official',
      },
      isDefault: true,
      priority: 10,
    });

    // Doctor Sarah Personal BYOK Account
    await providerAccountRepo.saveAccount({
      tenantId,
      userId: doctorUserId,
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Dr. Sarah Dedicated WhatsApp',
      senderIdentity: '201099999999',
      unencryptedConfig: {
        baseUrl: 'https://evolution.mdibridge.com',
        apiKey: 'dr_sarah_private_key',
        instanceName: 'dr-sarah-line',
      },
      isDefault: false,
      priority: 5,
    });

    // Resolve with userId: Should select Doctor Sarah's BYOK
    const resolvedDoctor = await providerVaultService.resolveAccount({
      tenantId,
      userId: doctorUserId,
      channel: 'whatsapp',
    });
    expect(resolvedDoctor.senderIdentity).toBe('201099999999');
    const docConfig = resolvedDoctor.decryptedConfig as { instanceName: string };
    expect(docConfig.instanceName).toBe('dr-sarah-line');

    // Resolve without userId: Should fallback to Clinic default
    const resolvedClinic = await providerVaultService.resolveAccount({
      tenantId,
      channel: 'whatsapp',
    });
    expect(resolvedClinic.senderIdentity).toBe('201000000000');
    const clinicConfig = resolvedClinic.decryptedConfig as { instanceName: string };
    expect(clinicConfig.instanceName).toBe('clinic-official');
  });
});
