import { describe, it, expect, beforeEach } from 'vitest';
import { inAppNotificationRepo } from '@/modules/notifications/infrastructure/in-app-notification.repo';
import { notificationOrchestrator } from '@/modules/notifications/application/orchestrator.service';
import type { ICommunicationService, SendMessageRequest } from '../../../specs/017-omnichannel-notifications/contracts/communication-service.contract';

describe('Notification Orchestrator End-to-End Fan-Out', () => {
  beforeEach(() => {
    inAppNotificationRepo.clear();
  });

  it('persists in-app alert and delegates external channel dispatch to communication service', async () => {
    const dispatchedMessages: Array<{ channel: string; destination: string; correlationId?: string }> = [];

    // Mock Communication Service
    const mockCommService: ICommunicationService = {
      async sendMessage(req: SendMessageRequest) {
        dispatchedMessages.push({
          channel: req.channel,
          destination: req.destination,
          correlationId: req.correlationId,
        });
        return {
          messageId: 'msg_test_123',
          status: 'dispatched',
          channel: req.channel,
          providerType: 'mock',
          providerAccountId: 'acc_mock',
          dispatchedAt: new Date(),
        };
      },
      async sendBatch() {
        return [];
      },
      async createCampaign() {
        return {
          campaignId: 'c_1',
          status: 'scheduled',
          totalRecipients: 0,
          queuedCount: 0,
        };
      },
    };

    const result = await notificationOrchestrator.notify(
      {
        eventId: 'evt_delayed_99',
        tenantId: 'clinic_cairo',
        recipientUserId: 'pat_456',
        category: 'appointment',
        priority: 'high',
        eventType: 'appointment.delayed',
        title: 'Doctor Delayed',
        message: 'Doctor is delayed by 20 minutes',
        metadata: {
          whatsappDestination: '+201000000099',
        },
        occurredAt: new Date(),
      },
      mockCommService
    );

    // 1. Verify Orchestration Result
    expect(result.inAppDelivered).toBe(true);
    expect(result.notificationId).toBe('evt_delayed_99');
    expect(result.externalDispatches.length).toBe(1);
    expect(result.externalDispatches[0].channel).toBe('whatsapp');
    expect(result.externalDispatches[0].status).toBe('dispatched');

    // 2. Verify In-App store has the record
    const feed = await inAppNotificationRepo.getFeed('pat_456');
    expect(feed.notifications.length).toBe(1);
    expect(feed.notifications[0].title).toBe('Doctor Delayed');

    // 3. Verify External Communications Call
    expect(dispatchedMessages.length).toBe(1);
    expect(dispatchedMessages[0].channel).toBe('whatsapp');
    expect(dispatchedMessages[0].destination).toBe('+201000000099');
    expect(dispatchedMessages[0].correlationId).toBe('evt_delayed_99');
  });
});
