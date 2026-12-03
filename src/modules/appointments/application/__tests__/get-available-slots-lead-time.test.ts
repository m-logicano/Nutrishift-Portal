import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getDoctorCustomizationsFromCache: vi.fn(),
  getCatalogItems: vi.fn(),
  getClinicDefaults: vi.fn(),
  getPractitioner: vi.fn(),
  getPractitionerDaySchedule: vi.fn(),
  getBookedIntervals: vi.fn(),
  getActiveHolds: vi.fn(),
  getActiveHoldIntervals: vi.fn(),
  getDoctorBreaks: vi.fn(),
  getClinicToday: vi.fn(),
  getClinicNowMinutes: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/modules/catalog/infrastructure/redis-catalog.repo', () => ({
  getDoctorCustomizationsFromCache: mocks.getDoctorCustomizationsFromCache,
}));
vi.mock('@/modules/catalog/service', () => ({
  getCatalogItems: mocks.getCatalogItems,
}));
vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: mocks.getClinicDefaults,
}));
vi.mock('@/modules/appointments/infrastructure/practitioner.repo', () => ({
  getPractitioner: mocks.getPractitioner,
}));
vi.mock('@/modules/appointments/infrastructure/schedule.repo', () => ({
  getPractitionerDaySchedule: mocks.getPractitionerDaySchedule,
}));
vi.mock('@/modules/appointments/infrastructure/appointment.repo', () => ({
  getBookedIntervals: mocks.getBookedIntervals,
}));
vi.mock('@/modules/appointments/infrastructure/queue.cache', () => ({
  getActiveHolds: mocks.getActiveHolds,
  getActiveHoldIntervals: mocks.getActiveHoldIntervals,
}));
vi.mock('@/modules/roster/infrastructure/roster-cache.repo', () => ({
  rosterCacheRepo: {
    getDoctorBreaks: mocks.getDoctorBreaks,
  },
}));
vi.mock('@/lib/timezone', () => ({
  getClinicToday: mocks.getClinicToday,
  getClinicNowMinutes: mocks.getClinicNowMinutes,
}));

import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { getAvailableSlots } from '../get-available-slots.action';

function buildClinicDefaultsWithLeadTimes(leadTimes: {
  staff: number;
  patient_portal: number;
  public: number;
}) {
  return {
    activePractitioners: [],
    bookingPolicies: {
      leadTimeMinutesByChannel: leadTimes,
    },
  };
}

describe('getAvailableSlots clinic-configurable leadTimeMinutes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getDoctorCustomizationsFromCache.mockResolvedValue([]);
    mocks.getCatalogItems.mockResolvedValue([]);
    mocks.getClinicDefaults.mockResolvedValue(
      buildClinicDefaultsWithLeadTimes(APPOINTMENTS_CONFIG.leadTimeMinutesByChannel)
    );
    mocks.getPractitioner.mockResolvedValue({
      name: 'DOC-1',
      practitioner_name: 'د. محمود',
      department: 'Nutrition',
    });
    mocks.getPractitionerDaySchedule.mockResolvedValue([
      { fromTime: '01:00', toTime: '05:00' },
      { fromTime: '09:00', toTime: '23:59' },
    ]);
    mocks.getBookedIntervals.mockResolvedValue([]);
    mocks.getActiveHolds.mockResolvedValue(new Map());
    mocks.getActiveHoldIntervals.mockResolvedValue([]);
    mocks.getDoctorBreaks.mockResolvedValue([]);
    mocks.getClinicToday.mockReturnValue('2026-11-28');
    // 23:05 local clinic time (11:05 PM)
    mocks.getClinicNowMinutes.mockReturnValue(23 * 60 + 5);
  });

  it('uses 0-minute default lead time for staff reception booking so 23:15 and 23:30 appear at 23:05', async () => {
    const result = await getAvailableSlots({
      practitionerId: 'DOC-1',
      date: '2026-11-28',
      durationMinutes: 15,
      locale: 'ar',
      bookingChannel: 'staff',
    });

    expect(result.slots.map((s) => s.startTime)).toEqual(['23:15', '23:30']);
    expect(result.availableSlotsCount).toBe(2);
  });

  it('uses 30-minute default lead time for patient_portal and public booking so 23:15 and 23:30 are excluded at 23:05', async () => {
    const portalResult = await getAvailableSlots({
      practitionerId: 'DOC-1',
      date: '2026-11-28',
      durationMinutes: 15,
      locale: 'ar',
      bookingChannel: 'patient_portal',
    });

    const publicResult = await getAvailableSlots({
      practitionerId: 'DOC-1',
      date: '2026-11-28',
      durationMinutes: 15,
      locale: 'en',
      bookingChannel: 'public',
    });

    const defaultResult = await getAvailableSlots({
      practitionerId: 'DOC-1',
      date: '2026-11-28',
      durationMinutes: 15,
      locale: 'en',
    });

    expect(portalResult.slots).toEqual([]);
    expect(publicResult.slots).toEqual([]);
    expect(defaultResult.slots).toEqual([]);
  });

  it('dynamically applies clinic DB overrides from bookingPolicies.leadTimeMinutesByChannel per channel', async () => {
    mocks.getClinicNowMinutes.mockReturnValue(22 * 60 + 40); // 22:40
    mocks.getClinicDefaults.mockResolvedValue(
      buildClinicDefaultsWithLeadTimes({
        staff: 15,          // 22:40 + 15 = 22:55 -> skips 22:45, starts at 23:00
        patient_portal: 45, // 22:40 + 45 = 23:25 -> starts at 23:30
        public: 60,         // 22:40 + 60 = 23:40 -> skips 23:30, 23:45+15=24:00 > 23:59 -> []
      })
    );

    const [staffRes, portalRes, publicRes] = await Promise.all([
      getAvailableSlots({
        practitionerId: 'DOC-1',
        date: '2026-11-28',
        durationMinutes: 15,
        bookingChannel: 'staff',
      }),
      getAvailableSlots({
        practitionerId: 'DOC-1',
        date: '2026-11-28',
        durationMinutes: 15,
        bookingChannel: 'patient_portal',
      }),
      getAvailableSlots({
        practitionerId: 'DOC-1',
        date: '2026-11-28',
        durationMinutes: 15,
        bookingChannel: 'public',
      }),
    ]);

    expect(staffRes.slots.map((s) => s.startTime)).toEqual(['23:00', '23:15', '23:30']);
    expect(portalRes.slots.map((s) => s.startTime)).toEqual(['23:30']);
    expect(publicRes.slots).toEqual([]);
  });

  it('does not apply lead time filtering on future dates', async () => {
    mocks.getClinicDefaults.mockResolvedValue(
      buildClinicDefaultsWithLeadTimes({
        staff: 120,
        patient_portal: 120,
        public: 120,
      })
    );

    const result = await getAvailableSlots({
      practitionerId: 'DOC-1',
      date: '2026-11-29',
      durationMinutes: 15,
      bookingChannel: 'public',
    });

    expect(result.slots[0]?.startTime).toBe('01:00');
    expect(result.availableSlotsCount).toBeGreaterThan(2);
  });
});
