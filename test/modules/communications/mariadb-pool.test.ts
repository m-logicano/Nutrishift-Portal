import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { isMariaDbConfigured, checkMariaDbHealth } from '@/server/db/pool';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { inAppNotificationRepo } from '@/modules/notifications/infrastructure/in-app-notification.repo';
import { campaignRepo } from '@/modules/communications/infrastructure/campaign.repo';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Pluggable Production MariaDB Pool Executor (Phase 10)', () => {
  const originalEnv = process.env.COMMUNICATION_VAULT_KEY;

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    providerAccountRepo.clear();
    communicationMessageRepo.clear();
    inAppNotificationRepo.clear();
    campaignRepo.clear();
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalEnv;
  });

  describe('MariaDB Datetime Formatting & Timezone Compliance', () => {
    it('formats dates strictly as YYYY-MM-DD HH:mm:ss without T or Z characters', () => {
      const fixedDate = new Date('2026-11-05T01:30:45Z');
      const formatted = formatMariaDbDateTime(fixedDate);

      expect(formatted).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
      expect(formatted).not.toContain('T');
      expect(formatted).not.toContain('Z');
      expect(formatted).not.toContain('.');
    });

    it('correctly anchors datetime to Africa/Cairo local time (+02:00 / +03:00)', () => {
      // 00:00 UTC should be 02:00 in Cairo (+02:00 standard time in winter)
      const utcMidnight = new Date(Date.UTC(2026, 10, 5, 0, 0, 0));
      const formatted = formatMariaDbDateTime(utcMidnight);
      expect(formatted).toBe('2026-11-05 02:00:00');
    });
  });

  describe('Database Pool Environment Configuration & Health Ping', () => {
    it('reports configuration status based on environment variables', () => {
      const configured = isMariaDbConfigured();
      expect(typeof configured).toBe('boolean');
    });

    it('executes health check without uncaught exceptions', async () => {
      const health = await checkMariaDbHealth();
      expect(health).toHaveProperty('isHealthy');
      expect(health).toHaveProperty('latencyMs');
      expect(health).toHaveProperty('message');
      expect(typeof health.isHealthy).toBe('boolean');
      expect(typeof health.latencyMs).toBe('number');
    });
  });

  describe('Dual-Driver Repository Operations & Parameter Binding', () => {
    it('persists and resolves provider accounts with priority sorting', async () => {
      const globalAccount = await providerAccountRepo.saveAccount({
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        accountName: 'Platform Global WA',
        senderIdentity: '+201000000001',
        unencryptedConfig: {
          accessToken: 'token_global',
          phoneNumberId: 'phone_global',
          wabaId: 'waba_global',
          apiVersion: 'v21.0',
        },
        priority: 100,
      });

      const tenantAccount = await providerAccountRepo.saveAccount({
        tenantId: 'clinic_alex',
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        accountName: 'Clinic Shared WA',
        senderIdentity: '+201000000002',
        unencryptedConfig: {
          accessToken: 'token_tenant',
          phoneNumberId: 'phone_tenant',
          wabaId: 'waba_tenant',
          apiVersion: 'v21.0',
        },
        priority: 10,
      });

      expect(globalAccount.id).toBeDefined();
      expect(tenantAccount.id).toBeDefined();

      const candidates = await providerAccountRepo.findCandidates('whatsapp', 'clinic_alex');
      expect(candidates.length).toBe(2);
      expect(candidates[0].id).toBe(tenantAccount.id);
      expect(candidates[1].id).toBe(globalAccount.id);
    });

    it('persists communication delivery audit records and updates status atomically', async () => {
      const message = await communicationMessageRepo.create({
        tenantId: 'clinic_cairo',
        sourceModule: 'billing',
        recipientId: 'patient_77',
        channel: 'sms',
        providerType: 'twilio_sms',
        destination: '+201112223334',
        status: 'queued',
      });

      expect(message.id).toBeDefined();
      expect(message.status).toBe('queued');

      await communicationMessageRepo.updateStatus(message.id, {
        status: 'dispatched',
        providerMessageId: 'tw_msg_999',
      });

      const updated = await communicationMessageRepo.findById(message.id);
      expect(updated?.status).toBe('dispatched');
      expect(updated?.provider_message_id).toBe('tw_msg_999');
    });

    it('persists in-app notifications and accurately calculates unread feed counts', async () => {
      const notif1 = await inAppNotificationRepo.create({
        tenantId: 'clinic_cairo',
        recipientUserId: 'patient_404',
        category: 'appointment',
        title: 'Diet Consultation Reminder',
        message: 'Your appointment is tomorrow at 10:00 AM.',
      });

      const notif2 = await inAppNotificationRepo.create({
        tenantId: 'clinic_cairo',
        recipientUserId: 'patient_404',
        category: 'billing',
        title: 'Invoice Issued',
        message: 'Invoice #INV-2026-001 is ready.',
      });

      const feed = await inAppNotificationRepo.getFeed('patient_404');
      expect(feed.unreadCount).toBe(2);
      expect(feed.notifications.length).toBe(2);

      await inAppNotificationRepo.markAsRead(notif1.id, 'patient_404');
      const feedAfterRead = await inAppNotificationRepo.getFeed('patient_404');
      expect(feedAfterRead.unreadCount).toBe(1);

      await inAppNotificationRepo.dismiss(notif2.id, 'patient_404');
      const feedAfterDismiss = await inAppNotificationRepo.getFeed('patient_404');
      expect(feedAfterDismiss.unreadCount).toBe(0);
      expect(feedAfterDismiss.notifications.length).toBe(1);
    });

    it('manages campaigns and recipient batch transactions', async () => {
      const campaign = await campaignRepo.createCampaign({
        tenant_id: 'clinic_cairo',
        name: 'Winter Wellness Promotion',
        channel: 'whatsapp',
        template_id: 'tmpl_wellness_2026',
        status: 'draft',
        total_recipients: 0,
        sent_count: 0,
        failed_count: 0,
      });

      expect(campaign.id).toBeDefined();

      const added = await campaignRepo.addRecipients(campaign.id, [
        { recipientId: 'p_1', destination: '+201011111111' },
        { recipientId: 'p_2', destination: '+201022222222' },
      ]);
      expect(added).toBe(2);

      const recipients = await campaignRepo.getRecipients(campaign.id, 'pending');
      expect(recipients.length).toBe(2);

      await campaignRepo.updateRecipientStatus(recipients[0].id, 'sent', 'msg_res_1');
      await campaignRepo.updateCampaignStatus(campaign.id, 'completed', {
        sentCount: 1,
        failedCount: 0,
      });

      const updatedCampaign = await campaignRepo.getCampaign(campaign.id);
      expect(updatedCampaign?.status).toBe('completed');
      expect(updatedCampaign?.sent_count).toBe(1);
      expect(updatedCampaign?.completed_at).toBeDefined();
    });
  });
});
