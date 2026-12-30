import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({ userId: 'admin_1', email: 'admin@delta.com' }),
}));

vi.mock('@/modules/auth/application/permission-engine', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/config/communications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/communications')>();
  return {
    ...actual,
    getRequiredDefaultTenantId: () => 'clinic_delta',
  };
});

import { campaignRepo } from '@/modules/communications/infrastructure/campaign.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { createAndScheduleCampaignAction } from '@/actions/campaigns';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Campaign Full Lifecycle Integration Test', () => {
  beforeEach(async () => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    campaignRepo.clear();
    providerAccountRepo.clear();

    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_delta',
      channel: 'email',
      providerType: 'smtp',
      accountName: 'Delta Clinic SMTP',
      senderIdentity: 'info@delta.com',
      unencryptedConfig: {
        host: 'smtp.delta.com',
        port: 587,
        secure: true,
        auth: { user: 'info', pass: 'secret' },
        fromEmail: 'info@delta.com',
        fromName: 'Delta Clinic',
      },
      isDefault: true,
    });
  });

  it('creates and executes campaign end-to-end via server action', async () => {
    const result = await createAndScheduleCampaignAction({
      tenantId: 'clinic_delta',
      name: 'Summer Wellness Week',
      channel: 'email',
      templateId: 'tpl_summer',
      messageBody: 'Drink at least 3 liters of water daily!',
      recipients: [
        { recipientId: 'p_101', destination: 'p101@test.com' },
        { recipientId: 'p_102', destination: 'p102@test.com' },
      ],
    });

    expect(result.success).toBe(true);
    expect(result.totalRecipients).toBe(2);

    const saved = await campaignRepo.getCampaign(result.campaignId);
    expect(saved).toBeDefined();
    expect(saved?.name).toBe('Summer Wellness Week');
  });
});
