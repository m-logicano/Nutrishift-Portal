import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/modules/catalog/infrastructure/redis-catalog.repo', () => ({
  getDoctorCustomizationsFromCache: vi.fn(),
  getCatalogServicesFromCache: vi.fn(),
}));

vi.mock('@/modules/catalog/service', () => ({
  getCatalogItems: vi.fn(),
  getPractitionerOverrides: vi.fn().mockRejectedValue(new Error('DocType not found')),
}));

vi.mock('@/modules/appointments/infrastructure/practitioner.repo', () => ({
  getPractitioner: vi.fn().mockResolvedValue({
    name: 'Mahmoud Mostafa',
    practitioner_name: 'Mahmoud Mostafa',
    department: 'Clinical Nutrition',
    practitioner_schedules: [],
  }),
}));

vi.mock('@/modules/appointments/infrastructure/schedule.repo', () => ({
  getPractitionerDaySchedule: vi.fn().mockResolvedValue([
    { fromTime: '10:00', toTime: '12:00' },
  ]),
}));

vi.mock('@/modules/appointments/infrastructure/appointment.repo', () => ({
  getBookedIntervals: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/modules/appointments/application/slot-hold.action', () => ({
  getActiveHolds: vi.fn().mockResolvedValue(new Set()),
  getActiveHoldIntervals: vi.fn().mockResolvedValue([]),
}));

describe('getAvailableSlots with Doctor Customizations (US3 - T008)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resolves doctor custom duration and buffer time using normalized practitioner ID', async () => {
    const { getDoctorCustomizationsFromCache } = await import(
      '@/modules/catalog/infrastructure/redis-catalog.repo'
    );
    const { getCatalogItems } = await import('@/modules/catalog/service');
    const { getAvailableSlots } = await import(
      '@/modules/appointments/application/get-available-slots.action'
    );

    vi.mocked(getDoctorCustomizationsFromCache).mockResolvedValue({
      'Mahmoud Mostafa': {
        practitioner_id: 'Mahmoud Mostafa',
        allowed_service_ids: ['new_visit'],
        allowed_package_ids: [],
        service_overrides: {
          new_visit: {
            custom_duration_minutes: 15,
            is_available: true,
          },
        },
        package_overrides: {},
        buffer_minutes: 0,
      },
    });

    vi.mocked(getCatalogItems).mockResolvedValue([
      {
        id: 'new_visit',
        item_code: 'new_visit',
        item_name: 'كشف عيادة جديد',
        item_group: 'Services',
        standard_rate_egp: 200,
        standard_rate_usd: 5,
        duration_minutes: 30, // Default is 30 min
        is_active: true,
        service_type: 'consultation',
        is_subscription_package: false,
      },
    ]);

    // Calling with slug 'dr-mahmoud-mostafa'
    const result = await getAvailableSlots({
      practitionerId: 'dr-mahmoud-mostafa',
      appointmentDate: '2026-11-20',
      catalogItemId: 'new_visit',
      locale: 'ar',
    });

    // Should resolve custom duration 15 min instead of default 30 min
    expect(result.durationMinutes).toBe(15);
    expect(result.slots.length).toBeGreaterThan(0);
    // With 15 min duration and 10:00 to 12:00 window, slots start at 10:00, 10:15, 10:30, etc.
    const firstSlot = result.slots[0];
    expect(firstSlot.startTime).toContain('10:00');
    expect(firstSlot.endTime).toContain('10:15');
  });
});
