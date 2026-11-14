import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { notificationPayloadToSendRequest } from '@/lib/queue/workers';
import { communicationService } from '@/modules/communications/application/communication.service';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import type { NotificationPayload } from '@/modules/notifications/types';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Unified Dispatcher via CommunicationService & notificationPayloadToSendRequest', () => {
  const originalEnv = process.env.COMMUNICATION_VAULT_KEY;

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    providerAccountRepo.clear();
    communicationMessageRepo.clear();
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalEnv;
  });

  it('correctly maps NotificationPayload to SendMessageRequest with explicit tenantId and no allowFallback', () => {
    const payload: NotificationPayload = {
      tenantId: 'clinic_cairo',
      type: 'appointment_reminder',
      channel: 'sms',
      to: '+201012345678',
      recipientId: 'pat_101',
      correlationId: 'app_555',
      priority: 1,
    };

    const request = notificationPayloadToSendRequest(
      payload,
      'Appointment Reminder',
      'Your appointment is at 4:00 PM'
    );

    expect(request.tenantId).toBe('clinic_cairo');
    expect(request.sourceModule).toBe('notifications');
    expect(request.correlationId).toBe('app_555');
    expect(request.recipientId).toBe('pat_101');
    expect(request.channel).toBe('sms');
    expect(request.destination).toBe('+201012345678');
    expect(request.subject).toBe('Appointment Reminder');
    expect(request.body).toBe('Your appointment is at 4:00 PM');
    expect(request.priority).toBe(1);
    expect('allowFallback' in request).toBe(false);
  });

  it('fails loudly when NotificationPayload omits tenantId', () => {
    const payload = {
      type: 'appointment_reminder',
      channel: 'sms',
      to: '+201012345678',
    } as NotificationPayload;

    expect(() =>
      notificationPayloadToSendRequest(payload, 'Appointment Reminder', 'Missing tenant')
    ).toThrow();
  });

  it('preserves custom tenantId when present in NotificationPayload', () => {
    const payload: NotificationPayload = {
      type: 'payment_receipt',
      channel: 'email',
      to: 'billing@patient.com',
      tenantId: 'custom_cairo_clinic',
    };

    const request = notificationPayloadToSendRequest(payload, 'Invoice Ready', 'Click here to pay');
    expect(request.tenantId).toBe('custom_cairo_clinic');
    expect(request.destination).toBe('billing@patient.com');
  });

  it('successfully routes mapped request through CommunicationService', async () => {
    // Setup platform email default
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
        auth: { user: 'no-reply@nutri-shift.com', pass: 'secret' },
        fromEmail: 'no-reply@nutri-shift.com',
        fromName: 'Nutrishift',
      },
      isDefault: true,
    });

    const payload: NotificationPayload = {
      tenantId: 'clinic_cairo',
      type: 'welcome',
      channel: 'email',
      to: 'newpatient@example.com',
      recipientId: 'pat_new',
      correlationId: 'user_reg_1',
    };

    const request = notificationPayloadToSendRequest(
      payload,
      'Welcome to Nutrishift',
      'We are glad to have you!'
    );

    const result = await communicationService.sendMessage(request);

    expect(result.status).toBe('dispatched');
    expect(result.channel).toBe('email');
    expect(result.providerType).toBe('smtp');

    const audit = await communicationMessageRepo.findByCorrelationId('user_reg_1');
    expect(audit.length).toBe(1);
    expect(audit[0].destination).toBe('newpatient@example.com');
    expect(audit[0].source_module).toBe('notifications');
  });
});
