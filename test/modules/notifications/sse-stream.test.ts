import { describe, it, expect, beforeEach } from 'vitest';
import { inAppNotificationRepo } from '@/modules/notifications/infrastructure/in-app-notification.repo';
import { inAppFeedService } from '@/modules/notifications/application/in-app-feed.service';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';
import type { InAppStreamEvent } from '../../../specs/017-omnichannel-notifications/contracts/in-app-stream.contract';

describe('In-App Notification Feed & Real-Time SSE Stream', () => {
  beforeEach(() => {
    inAppNotificationRepo.clear();
  });

  it('delivers notification instantly via broker and updates unread badge count', async () => {
    const receivedEvents: InAppStreamEvent[] = [];

    // Subscribe client to user's channel
    const unsubscribe = notificationSseBroker.subscribe('patient_100', (event) => {
      receivedEvents.push(event);
    });

    // Create in-app notification
    const notification = await inAppFeedService.createNotification({
      tenantId: 'clinic_cairo',
      recipientUserId: 'patient_100',
      category: 'appointment',
      priority: 'high',
      title: 'Doctor Running Late',
      message: 'Dr. Sara is 15 minutes delayed.',
      actionUrl: '/patient/appointments/123',
    });

    expect(notification.id).toBeDefined();
    expect(notification.isRead).toBe(false);

    // Verify stream events received
    expect(receivedEvents.length).toBe(2);
    expect(receivedEvents[0].type).toBe('NOTIFICATION_RECEIVED');
    if (receivedEvents[0].type === 'NOTIFICATION_RECEIVED') {
      expect(receivedEvents[0].data.title).toBe('Doctor Running Late');
    }

    expect(receivedEvents[1].type).toBe('UNREAD_COUNT_CHANGED');
    if (receivedEvents[1].type === 'UNREAD_COUNT_CHANGED') {
      expect(receivedEvents[1].count).toBe(1);
    }

    // Mark as read and verify count decrement event
    await inAppFeedService.markAsRead(notification.id, 'patient_100');
    expect(receivedEvents.length).toBe(3);
    expect(receivedEvents[2].type).toBe('UNREAD_COUNT_CHANGED');
    if (receivedEvents[2].type === 'UNREAD_COUNT_CHANGED') {
      expect(receivedEvents[2].count).toBe(0);
    }

    unsubscribe();
  });

  it('marks all as read and sets unread count to 0', async () => {
    await inAppFeedService.createNotification({
      tenantId: 'clinic_cairo',
      recipientUserId: 'doctor_55',
      category: 'clinical',
      title: 'Lab Result 1',
      message: 'Blood test ready',
    });
    await inAppFeedService.createNotification({
      tenantId: 'clinic_cairo',
      recipientUserId: 'doctor_55',
      category: 'clinical',
      title: 'Lab Result 2',
      message: 'Lipid profile ready',
    });

    const feedBefore = await inAppFeedService.getFeed('doctor_55');
    expect(feedBefore.unreadCount).toBe(2);

    await inAppFeedService.markAllAsRead('doctor_55');
    const feedAfter = await inAppFeedService.getFeed('doctor_55');
    expect(feedAfter.unreadCount).toBe(0);
  });
});
