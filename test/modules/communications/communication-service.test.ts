import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { communicationService } from '@/modules/communications/application/communication.service';
import { campaignRepo } from '@/modules/communications/infrastructure/campaign.repo';
import { notificationPayloadToSendRequest } from '@/lib/queue/workers';
import type { NotificationPayload } from '@/modules/notifications/types';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Standalone CommunicationService Integration', () => {
  const originalEnv = process.env.COMMUNICATION_VAULT_KEY;

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    providerAccountRepo.clear();
    communicationMessageRepo.clear();
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalEnv;
  });

  it('successfully dispatches a standalone message and records audit log', async () => {
    // 1. Setup clinic email provider account
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      channel: 'email',
      providerType: 'smtp',
      accountName: 'Cairo Clinic SMTP',
      senderIdentity: 'billing@nutri-shift.com',
      unencryptedConfig: {
        host: 'mail.nutri-shift.com',
        port: 465,
        secure: true,
        auth: { user: 'billing@nutri-shift.com', pass: 'secret' },
        fromEmail: 'billing@nutri-shift.com',
        fromName: 'Nutrishift Billing',
      },
      isDefault: true,
    });

    // 2. Dispatch message from billing module (completely independent of notifications)
    const result = await communicationService.sendMessage({
      tenantId: 'clinic_cairo',
      sourceModule: 'billing',
      correlationId: 'inv_12345',
      recipientId: 'pat_001',
      channel: 'email',
      destination: 'patient@example.com',
      subject: 'Invoice #12345 Receipt',
      body: 'Your invoice has been paid in full.',
    });

    expect(result.status).toBe('dispatched');
    expect(result.channel).toBe('email');
    expect(result.providerType).toBe('smtp');

    // 3. Verify audit record in communication_messages
    const messages = await communicationMessageRepo.findByCorrelationId('inv_12345');
    expect(messages.length).toBe(1);
    expect(messages[0].status).toBe('dispatched');
    expect(messages[0].source_module).toBe('billing');
    expect(messages[0].destination).toBe('patient@example.com');
  });

  it('fails loud and records failed status in audit log when dispatch fails', async () => {
    // Setup a broken provider config that will fail adapter dispatch
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_alex',
      channel: 'email',
      providerType: 'resend',
      accountName: 'Broken Resend',
      senderIdentity: 'bad@test.com',
      unencryptedConfig: {
        apiKey: 're_invalid_test_key',
        fromEmail: 'bad@test.com',
        fromName: 'Bad Test',
      },
      isDefault: true,
    });

    // Mock global fetch to return 401
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: 'Invalid API key' }), { status: 401 });

    try {
      await expect(
        communicationService.sendMessage({
          tenantId: 'clinic_alex',
          sourceModule: 'auth',
          recipientId: 'user_1',
          channel: 'email',
          destination: 'user@test.com',
          body: 'Your OTP is 123456',
        })
      ).rejects.toThrow(/Resend Email API Error \(HTTP 401\)/);

      // Verify audit log has status = 'failed'
      const audit = await communicationMessageRepo.findByRecipient('user_1');
      expect(audit.length).toBe(1);
      expect(audit[0].status).toBe('failed');
      expect(audit[0].error_code).toBe('DISPATCH_ERROR');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('processes NotificationPayload from BullMQ worker through communicationService.sendMessage', async () => {
    // Setup platform default provider
    await providerAccountRepo.saveAccount({
      tenantId: null,
      channel: 'email',
      providerType: 'smtp',
      accountName: 'Platform SMTP',
      senderIdentity: 'no-reply@nutri-shift.com',
      unencryptedConfig: {
        host: 'mail.nutri-shift.com',
        port: 465,
        secure: true,
        auth: { user: 'no-reply@nutri-shift.com', pass: 'pass' },
        fromEmail: 'no-reply@nutri-shift.com',
        fromName: 'Nutrishift',
      },
      isDefault: true,
    });

    const payload: NotificationPayload = {
      tenantId: 'clinic_cairo',
      type: 'appointment_reminder',
      channel: 'email',
      to: 'patient@example.com',
      recipientId: 'pat_bullmq_1',
      correlationId: 'job_12345',
    };

    const request = notificationPayloadToSendRequest(
      payload,
      'Your Appointment is Confirmed',
      'Please arrive 10 minutes early.'
    );

    const result = await communicationService.sendMessage(request);

    expect(result.status).toBe('dispatched');
    expect(result.channel).toBe('email');
    expect(result.providerType).toBe('smtp');

    const audit = await communicationMessageRepo.findByCorrelationId('job_12345');
    expect(audit.length).toBe(1);
    expect(audit[0].recipient_id).toBe('pat_bullmq_1');
    expect(audit[0].status).toBe('dispatched');
    expect(audit[0].body).toBe('Please arrive 10 minutes early.');
    expect(audit[0].error_message).toBeNull();
  });

  it('verifies communicationMessageRepo.create writes to body and keeps error_message null on success', async () => {
    const record = await communicationMessageRepo.create({
      tenantId: 'clinic_cairo',
      sourceModule: 'marketing',
      recipientId: 'pat_test_999',
      channel: 'sms',
      providerType: 'twilio_sms',
      destination: '+201011112222',
      body: 'Your nutrition tip for today is ready!',
      status: 'dispatched',
    });

    expect(record.body).toBe('Your nutrition tip for today is ready!');
    expect(record.error_message).toBeNull();

    const fetched = await communicationMessageRepo.findById(record.id);
    expect(fetched).not.toBeNull();
    expect(fetched?.body).toBe('Your nutrition tip for today is ready!');
    expect(fetched?.error_message).toBeNull();
  });

  it('persists campaign and recipients to campaignRepo when createCampaign is invoked', async () => {
    campaignRepo.clear();

    const campaignResponse = await communicationService.createCampaign({
      tenantId: 'clinic_giza',
      name: 'Spring Health Challenge',
      channel: 'whatsapp',
      templateId: 'tpl_spring_health',
      targetRecipientIds: ['pat_spring_1', 'pat_spring_2'],
      recipients: [
        { recipientId: 'pat_spring_1', destination: '+201012345678' },
        { recipientId: 'pat_spring_2', destination: '+201087654321' },
      ],
    });

    expect(campaignResponse.campaignId).toBeDefined();
    expect(campaignResponse.status).toBe('scheduled');
    expect(campaignResponse.totalRecipients).toBe(2);

    const persisted = await campaignRepo.getCampaign(campaignResponse.campaignId);
    expect(persisted).not.toBeNull();
    expect(persisted?.name).toBe('Spring Health Challenge');
    expect(persisted?.channel).toBe('whatsapp');

    const recipients = await campaignRepo.getRecipients(campaignResponse.campaignId);
    expect(recipients.length).toBe(2);
    expect(recipients[0].destination).toBe('+201012345678');
  });
});
