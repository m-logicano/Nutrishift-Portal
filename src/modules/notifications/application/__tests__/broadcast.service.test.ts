import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  resolveTargetRecipientsMock,
  createBroadcastMock,
  createBatchMock,
  ssePublishMock,
} = vi.hoisted(() => ({
  resolveTargetRecipientsMock: vi.fn(),
  createBroadcastMock: vi.fn(),
  createBatchMock: vi.fn(),
  ssePublishMock: vi.fn(),
}));

vi.mock('../cohort-filter.service', () => ({
  cohortFilterService: {
    resolveTargetRecipients: resolveTargetRecipientsMock,
  },
}));

vi.mock('../../infrastructure/notification-broadcast.repo', () => ({
  notificationBroadcastRepo: {
    createBroadcast: createBroadcastMock,
  },
}));

vi.mock('../../infrastructure/in-app-notification.repo', () => ({
  inAppNotificationRepo: {
    createBatch: createBatchMock,
  },
}));

vi.mock('../../infrastructure/sse-broker', () => ({
  notificationSseBroker: {
    publish: ssePublishMock,
  },
}));

import { NotificationBroadcastService } from '../broadcast.service';

describe('NotificationBroadcastService (per-recipient interpolation & SSE fan-out)', () => {
  const service = new NotificationBroadcastService();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('interpolates title and message per recipient and publishes each recipient’s OWN record over SSE', async () => {
    resolveTargetRecipientsMock.mockResolvedValue([
      { userId: 'usr_1', patientName: 'أحمد علي' },
      { userId: 'usr_2', patientName: 'سارة حسن' },
    ]);

    createBroadcastMock.mockResolvedValue({
      id: 'bcast_1',
      created_at: '2026-12-29T10:00:00.000Z',
    });

    createBatchMock.mockImplementation(async (inputs) =>
      inputs.map(
        (
          item: {
            recipientUserId: string;
            category: string;
            priority: string;
            title: string;
            message: string;
            actionUrl: string | null;
          },
          idx: number
        ) => ({
          id: `notif_${idx + 1}`,
          recipient_user_id: item.recipientUserId,
          category: item.category,
          priority: item.priority,
          title: item.title,
          message: item.message,
          action_url: item.actionUrl,
          created_at: '2026-12-29T10:00:00.000Z',
        })
      )
    );
    ssePublishMock.mockResolvedValue(undefined);

    const res = await service.sendBroadcast({
      tenantId: 'nutrishift',
      senderUserId: 'admin_1',
      title: 'أهلاً {{patientName}}',
      message: 'لديك تحديث جديد في خطتك يا {{patientName}}',
      category: 'clinical',
      priority: 'high',
      actionUrl: '/portal',
      templateId: 'mtpl_bcast1',
      criteria: { audienceType: 'all_patients' },
    });

    expect(res).toEqual({
      success: true,
      broadcastId: 'bcast_1',
      recipientsCount: 2,
      dispatchedAt: '2026-12-29T10:00:00.000Z',
    });

    expect(createBatchMock).toHaveBeenCalledWith([
      expect.objectContaining({
        recipientUserId: 'usr_1',
        title: 'أهلاً أحمد علي',
        message: 'لديك تحديث جديد في خطتك يا أحمد علي',
        metadataJson: { broadcastId: 'bcast_1', templateId: 'mtpl_bcast1' },
      }),
      expect.objectContaining({
        recipientUserId: 'usr_2',
        title: 'أهلاً سارة حسن',
        message: 'لديك تحديث جديد في خطتك يا سارة حسن',
        metadataJson: { broadcastId: 'bcast_1', templateId: 'mtpl_bcast1' },
      }),
    ]);

    // Allow non-blocking fanOutSse microtasks to flush
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(ssePublishMock).toHaveBeenCalledTimes(2);
    expect(ssePublishMock).toHaveBeenNthCalledWith(1, 'usr_1', {
      type: 'NOTIFICATION_RECEIVED',
      data: expect.objectContaining({
        id: 'notif_1',
        title: 'أهلاً أحمد علي',
        message: 'لديك تحديث جديد في خطتك يا أحمد علي',
      }),
    });
    expect(ssePublishMock).toHaveBeenNthCalledWith(2, 'usr_2', {
      type: 'NOTIFICATION_RECEIVED',
      data: expect.objectContaining({
        id: 'notif_2',
        title: 'أهلاً سارة حسن',
        message: 'لديك تحديث جديد في خطتك يا سارة حسن',
      }),
    });
  });

  it('throws when cohort criteria matches zero patients', async () => {
    resolveTargetRecipientsMock.mockResolvedValue([]);

    await expect(
      service.sendBroadcast({
        tenantId: 'nutrishift',
        senderUserId: 'admin_1',
        title: 'Test',
        message: 'Test',
        category: 'general',
        priority: 'normal',
        criteria: { audienceType: 'all_patients' },
      })
    ).rejects.toThrow();

    expect(createBroadcastMock).not.toHaveBeenCalled();
  });
});
