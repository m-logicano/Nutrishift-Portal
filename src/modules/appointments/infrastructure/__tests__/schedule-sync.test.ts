import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getPractitionerDaySchedule,
  getDoctorScheduleBounds,
  getPractitionerDayScheduleSnapshot,
} from '../schedule.repo';
import type { PractitionerDoc } from '../practitioner.repo';

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: vi.fn(),
  },
}));

vi.mock('../practitioner.repo', () => ({
  getPractitioner: vi.fn(),
}));

vi.mock('@/modules/roster/infrastructure/roster-cache.repo', () => ({
  rosterCacheRepo: {
    getStaffScheduleByPractitioner: vi.fn(),
  },
}));

import { rosterCacheRepo } from '@/modules/roster/infrastructure/roster-cache.repo';
import { erpnext } from '@/lib/erpnext/client';

describe('schedule.repo dual-source resolution', () => {
  const mockPractitioner: PractitionerDoc = {
    name: 'Mahmoud Mostafa',
    practitioner_name: 'Mahmoud Mostafa',
    department: 'Clinical Nutrition',
    practitioner_schedules: [
      {
        schedule: 'Dr. Mahmoud Mostafa - Clinical Nutrition Schedule',
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('derives bounds from working windows correctly', () => {
    const windows = [
      { fromTime: '09:00', toTime: '13:00' },
      { fromTime: '16:00', toTime: '21:00' },
    ];
    const bounds = getDoctorScheduleBounds(windows);
    expect(bounds).toEqual({
      schedStart: '09:00',
      schedEnd: '21:00',
    });
  });

  it('returns null bounds when windows array is empty', () => {
    const bounds = getDoctorScheduleBounds([]);
    expect(bounds).toEqual({
      schedStart: null,
      schedEnd: null,
    });
  });

  it('uses portal Redis schedule as primary source when configured', async () => {
    vi.mocked(rosterCacheRepo.getStaffScheduleByPractitioner).mockResolvedValueOnce({
      userId: 'admin@nutri-shift.com',
      employeeId: 'admin@nutri-shift.com',
      practitionerId: 'Mahmoud Mostafa',
      days: [
        {
          dayOfWeek: 'Sunday',
          dayNumber: 0,
          isWorkingDay: true,
          fromTime: '10:00',
          toTime: '18:00',
          slotDurationMinutes: 30,
          periods: [
            {
              id: 'p1',
              periodName: 'فترة رئيسية',
              fromTime: '10:00',
              toTime: '14:00',
              slotDurationMinutes: 30,
              breaks: [],
            },
            {
              id: 'p2',
              periodName: 'فترة مسائية',
              fromTime: '15:00',
              toTime: '18:00',
              slotDurationMinutes: 30,
              breaks: [],
            },
          ],
        },
      ],
      updatedAt: new Date().toISOString(),
    });

    const windows = await getPractitionerDaySchedule(mockPractitioner, '2026-11-08'); // Sunday
    expect(windows).toEqual([
      { fromTime: '10:00', toTime: '14:00', periodIndex: 0, periodName: 'فترة رئيسية' },
      { fromTime: '15:00', toTime: '18:00', periodIndex: 1, periodName: 'فترة مسائية' },
    ]);
    expect(erpnext.get).not.toHaveBeenCalled();
  });

  it('returns empty array when day is explicitly marked as day off in portal schedule', async () => {
    vi.mocked(rosterCacheRepo.getStaffScheduleByPractitioner).mockResolvedValueOnce({
      userId: 'admin@nutri-shift.com',
      employeeId: 'admin@nutri-shift.com',
      practitionerId: 'Mahmoud Mostafa',
      days: [
        {
          dayOfWeek: 'Friday',
          dayNumber: 5,
          isWorkingDay: false,
          fromTime: '00:00',
          toTime: '00:00',
          slotDurationMinutes: 30,
          periods: [],
        },
      ],
      updatedAt: new Date().toISOString(),
    });

    const windows = await getPractitionerDaySchedule(mockPractitioner, '2026-11-06'); // Friday
    expect(windows).toEqual([]);
    expect(erpnext.get).not.toHaveBeenCalled();
  });

  it('falls back to ERPNext Practitioner Schedule when no portal schedule is cached', async () => {
    vi.mocked(rosterCacheRepo.getStaffScheduleByPractitioner).mockResolvedValueOnce(null);
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'Dr. Mahmoud Mostafa - Clinical Nutrition Schedule',
      time_slots: [
        {
          day_of_week: 'Sunday',
          from_time: '09:00:00',
          to_time: '21:00:00',
        },
      ],
    });

    const windows = await getPractitionerDaySchedule(mockPractitioner, '2026-11-08'); // Sunday
    expect(windows).toEqual([{ fromTime: '09:00', toTime: '21:00' }]);
    expect(erpnext.get).toHaveBeenCalledWith(
      '/api/resource/Practitioner Schedule/Dr.%20Mahmoud%20Mostafa%20-%20Clinical%20Nutrition%20Schedule',
      expect.anything(),
      expect.anything()
    );
  });

  it('returns multi-window snapshot and resolves active evening shift without dawn collapse', async () => {
    const { getPractitioner } = await import('../practitioner.repo');
    vi.mocked(getPractitioner).mockResolvedValueOnce(mockPractitioner);
    vi.mocked(rosterCacheRepo.getStaffScheduleByPractitioner).mockResolvedValueOnce({
      userId: 'admin@nutri-shift.com',
      employeeId: 'admin@nutri-shift.com',
      practitionerId: 'Mahmoud Mostafa',
      days: [
        {
          dayOfWeek: 'Sunday',
          dayNumber: 0,
          isWorkingDay: true,
          fromTime: '01:00',
          toTime: '23:59',
          slotDurationMinutes: 30,
          periods: [
            {
              id: 'p1',
              periodName: 'فجر',
              fromTime: '01:00',
              toTime: '05:00',
              slotDurationMinutes: 30,
              breaks: [],
            },
            {
              id: 'p2',
              periodName: 'مسائية',
              fromTime: '09:00',
              toTime: '23:59',
              slotDurationMinutes: 30,
              breaks: [],
            },
          ],
        },
      ],
      updatedAt: new Date().toISOString(),
    });

    const snapshot = await getPractitionerDayScheduleSnapshot(
      'Mahmoud Mostafa',
      '2026-11-08',
      21 * 60 + 1
    );

    expect(snapshot.configurationError).toBeUndefined();
    expect(snapshot.windows).toHaveLength(2);
    expect(snapshot.activeBounds).toEqual({
      schedStart: '09:00',
      schedEnd: '23:59',
      activeWindowIndex: 1,
      resolutionReason: 'active_now',
    });
  });

  it('captures explicit configurationError on getPractitionerDayScheduleSnapshot instead of silent null catch', async () => {
    const { getPractitioner } = await import('../practitioner.repo');
    const { ConfigurationError } = await import('@/lib/errors');
    vi.mocked(getPractitioner).mockResolvedValueOnce({
      ...mockPractitioner,
      practitioner_schedules: [],
    });
    vi.mocked(rosterCacheRepo.getStaffScheduleByPractitioner).mockResolvedValueOnce(null);

    const noSchedSnapshot = await getPractitionerDayScheduleSnapshot(
      'Mahmoud Mostafa',
      '2026-11-08',
      12 * 60
    );

    expect(noSchedSnapshot.windows).toEqual([]);
    expect(noSchedSnapshot.activeBounds.resolutionReason).toBe('error');
    expect(noSchedSnapshot.configurationError).toContain('Mahmoud Mostafa');

    vi.mocked(getPractitioner).mockRejectedValueOnce(
      new ConfigurationError('practitioner_schedules', 'No Practitioner Schedule linked in ERPNext')
    );

    const errSnapshot = await getPractitionerDayScheduleSnapshot(
      'Dr. Unlinked',
      '2026-11-08',
      12 * 60
    );
    expect(errSnapshot.configurationError).toContain('No Practitioner Schedule linked in ERPNext');
  });
});
