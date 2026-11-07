import { describe, it, expect } from 'vitest';
import { notificationBroadcastService } from '@/modules/notifications/application/broadcast.service';
import { notificationBroadcastRepo } from '@/modules/notifications/infrastructure/notification-broadcast.repo';

describe('NotificationBroadcastService', () => {
  it('successfully dispatches broadcast and creates records', async () => {
    const result = await notificationBroadcastService.sendBroadcast({
      tenantId: 'clinic_test',
      senderUserId: 'doctor_1',
      title: 'تنبيه فحص دوري',
      message: 'نرجو الحضور لإجراء الفحص الدوري الأسبوعي.',
      category: 'clinical',
      priority: 'high',
      actionUrl: '/diet-plan',
      criteria: {
        audienceType: 'custom_selection',
        specificPatientIds: ['user_test_1', 'user_test_2'],
      },
    });

    expect(result.success).toBe(true);
    expect(result.recipientsCount).toBe(2);
    expect(result.broadcastId).toBeDefined();

    const saved = await notificationBroadcastRepo.getBroadcastById(result.broadcastId);
    expect(saved).not.toBeNull();
    expect(saved?.title).toBe('تنبيه فحص دوري');
    expect(saved?.total_recipients).toBe(2);
  });

  it('throws error when no recipients match criteria', async () => {
    await expect(
      notificationBroadcastService.sendBroadcast({
        tenantId: 'clinic_test',
        senderUserId: 'doctor_1',
        title: 'رسالة فارغة',
        message: 'محتوى الرسالة.',
        category: 'general',
        priority: 'low',
        criteria: {
          audienceType: 'custom_selection',
          specificPatientIds: [],
        },
      })
    ).rejects.toThrow();
  });
});
