import { describe, it, expect, beforeEach } from 'vitest';
import { campaignRepo } from '@/modules/communications/infrastructure/campaign.repo';
import { campaignRunnerService } from '@/modules/communications/application/campaign-runner.service';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Campaign Runner Service Batch Execution', () => {
  beforeEach(async () => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    campaignRepo.clear();
    providerAccountRepo.clear();

    // Setup clinic email provider account
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      channel: 'email',
      providerType: 'smtp',
      accountName: 'Campaign SMTP',
      senderIdentity: 'newsletter@nutri-shift.com',
      unencryptedConfig: {
        host: 'mail.nutri-shift.com',
        port: 465,
        secure: true,
        auth: { user: 'newsletter@nutri-shift.com', pass: 'secret' },
        fromEmail: 'newsletter@nutri-shift.com',
        fromName: 'Nutrishift Newsletter',
      },
      isDefault: true,
    });
  });

  it('batches recipients, throttles dispatch, and completes campaign lifecycle', async () => {
    const campaign = await campaignRepo.createCampaign({
      tenant_id: 'clinic_cairo',
      name: 'Ramadan Healthy Eating Drive',
      channel: 'email',
      template_id: 'tpl_ramadan_1',
      status: 'scheduled',
      total_recipients: 0,
      sent_count: 0,
      failed_count: 0,
      scheduled_at: null,
      completed_at: null,
    });

    await campaignRepo.addRecipients(campaign.id, [
      { recipientId: 'pat_1', destination: 'pat1@test.com' },
      { recipientId: 'pat_2', destination: 'pat2@test.com' },
      { recipientId: 'pat_3', destination: 'pat3@test.com' },
      { recipientId: 'pat_4', destination: 'pat4@test.com' },
    ]);

    const result = await campaignRunnerService.executeCampaign(
      campaign.id,
      'Welcome to the Ramadan Nutrition Guide!',
      2, // batch size of 2
      10 // 10ms delay between batches
    );

    expect(result.sentCount).toBe(4);
    expect(result.failedCount).toBe(0);

    const updated = await campaignRepo.getCampaign(campaign.id);
    expect(updated?.status).toBe('completed');
    expect(updated?.sent_count).toBe(4);
    expect(updated?.completed_at).toBeDefined();
  });
});
