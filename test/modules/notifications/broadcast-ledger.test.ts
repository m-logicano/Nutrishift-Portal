import { describe, it, expect } from 'vitest';
import { notificationBroadcastRepo } from '@/modules/notifications/infrastructure/notification-broadcast.repo';

describe('NotificationBroadcastRepository - Ledger & Read Telemetry', () => {
  it('records broadcast and retrieves list with read rate percentage', async () => {
    const tenantId = 'clinic_telemetry_test';

    const created = await notificationBroadcastRepo.createBroadcast({
      tenantId,
      senderUserId: 'doctor_1',
      title: 'إشعار جماعي للمشتركين',
      message: 'رسالة إشعارية للتجربة.',
      category: 'general',
      priority: 'normal',
      totalRecipients: 50,
    });

    expect(created.id).toBeDefined();

    const ledger = await notificationBroadcastRepo.listBroadcastsWithReadStats(tenantId);
    expect(ledger.length).toBeGreaterThanOrEqual(1);

    const found = ledger.find((b) => b.id === created.id);
    expect(found).toBeDefined();
    expect(found?.title).toBe('إشعار جماعي للمشتركين');
    expect(found?.totalRecipients).toBe(50);
    expect(found?.readRatePercentage).toBeDefined();
  });
});
