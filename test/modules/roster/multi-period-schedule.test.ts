import { describe, it, expect } from 'vitest';
import {
  DayWorkingConfigSchema,
  type DayWorkingConfig,
  type WorkingPeriod,
} from '@/modules/roster/domain/roster.types';
import { formatStaffDisplayName, formatTimeRange } from '@/modules/roster/domain/schedule-formatter';
import { generateAvailableSlots } from '@/modules/appointments/domain/slot-generator';
import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';
import type { DoctorBreak } from '@/modules/roster/domain/roster.types';

describe('Multi-Period Day Scheduling & ERPNext Time Slots Mapping', () => {
  it('validates a day with multiple working periods (split shifts) and in-period breaks', () => {
    const period1: WorkingPeriod = {
      id: 'p1',
      periodName: 'فترة صباحية',
      fromTime: '09:00',
      toTime: '13:00',
      slotDurationMinutes: 30,
      breaks: [
        {
          id: 'b1',
          fromTime: '11:30',
          toTime: '12:00',
          reason: 'صلاة واستراحة قصيرة',
        },
      ],
    };

    const period2: WorkingPeriod = {
      id: 'p2',
      periodName: 'فترة مسائية',
      fromTime: '17:00',
      toTime: '21:00',
      slotDurationMinutes: 30,
      breaks: [],
    };

    const dayConfig: DayWorkingConfig = {
      dayOfWeek: 'Sunday',
      dayNumber: 0,
      isWorkingDay: true,
      fromTime: '09:00',
      toTime: '21:00',
      slotDurationMinutes: 30,
      periods: [period1, period2],
    };

    const parsed = DayWorkingConfigSchema.parse(dayConfig);
    expect(parsed.periods).toHaveLength(2);
    expect(parsed.periods?.[0]?.breaks).toHaveLength(1);
    expect(parsed.periods?.[0]?.breaks[0]?.reason).toBe('صلاة واستراحة قصيرة');
    expect(parsed.periods?.[1]?.fromTime).toBe('17:00');
  });

  it('correctly maps multi-period schedule to ERPNext time_slots child table rows', () => {
    const days: DayWorkingConfig[] = [
      {
        dayOfWeek: 'Sunday',
        dayNumber: 0,
        isWorkingDay: true,
        fromTime: '09:00',
        toTime: '21:00',
        slotDurationMinutes: 30,
        periods: [
          { id: '1', fromTime: '09:00', toTime: '13:00', slotDurationMinutes: 30, breaks: [] },
          { id: '2', fromTime: '17:00', toTime: '21:00', slotDurationMinutes: 30, breaks: [] },
        ],
      },
      {
        dayOfWeek: 'Friday',
        dayNumber: 5,
        isWorkingDay: false,
        fromTime: '00:00',
        toTime: '00:00',
        slotDurationMinutes: 30,
        periods: [],
      },
    ];

    // Adapter mapping logic
    const timeSlotRows = days.flatMap((day) => {
      if (!day.isWorkingDay) return [];
      const periods = day.periods && day.periods.length > 0
        ? day.periods
        : [{ fromTime: day.fromTime || '09:00', toTime: day.toTime || '17:00' }];

      return periods.map((p) => ({
        day_of_week: day.dayOfWeek,
        from_time: `${p.fromTime}:00`,
        to_time: `${p.toTime}:00`,
      }));
    });

    expect(timeSlotRows).toHaveLength(2);
    expect(timeSlotRows[0]).toEqual({
      day_of_week: 'Sunday',
      from_time: '09:00:00',
      to_time: '13:00:00',
    });
    expect(timeSlotRows[1]).toEqual({
      day_of_week: 'Sunday',
      from_time: '17:00:00',
      to_time: '21:00:00',
    });
  });

  it('generates appointment slots across multiple periods and suppresses in-period breaks', () => {
    const workingWindows: WorkingWindow[] = [
      { fromTime: '09:00', toTime: '11:00' }, // 4 slots: 09:00, 09:30, 10:00, 10:30
      { fromTime: '17:00', toTime: '19:00' }, // 4 slots: 17:00, 17:30, 18:00, 18:30
    ];

    const inPeriodBreaks: DoctorBreak[] = [
      {
        id: 'brk-1',
        practitionerId: 'DOC-01',
        breakFrom: '09:30',
        breakTo: '10:00',
        reason: 'صلاة الضحى',
        everyDay: true,
      },
    ];

    const slots = generateAvailableSlots(
      workingWindows,
      30, // 30 min duration
      [], // no booked
      new Map(),
      undefined,
      { breaks: inPeriodBreaks }
    );

    // Total 8 slots
    expect(slots).toHaveLength(8);

    // The 09:30 slot should be suppressed as a break
    const slot0930 = slots.find((s) => s.startTime === '09:30');
    expect(slot0930).toBeDefined();
    expect(slot0930?.isAvailable).toBe(false);
    expect(slot0930?.status).toBe('break');

    // The 09:00 and 10:00 slots should remain available
    const slot0900 = slots.find((s) => s.startTime === '09:00');
    expect(slot0900?.isAvailable).toBe(true);

    const slot1700 = slots.find((s) => s.startTime === '17:00');
    expect(slot1700?.isAvailable).toBe(true);
  });

  describe('formatStaffDisplayName (Arabic Name Formatting Bug Fix)', () => {
    it('formats doctor names with honorific without single-letter truncation', () => {
      expect(formatStaffDisplayName('د. محمود مصطفى')).toBe('د. محمود');
      expect(formatStaffDisplayName('د/ ندى أحمد')).toBe('د. ندى');
      expect(formatStaffDisplayName('دكتور شادي لبيب')).toBe('د. شادي');
    });

    it('formats receptionist and teacher names with honorifics', () => {
      expect(formatStaffDisplayName('أ. سارة إبراهيم')).toBe('أ. سارة');
      expect(formatStaffDisplayName('أستاذة منى')).toBe('أ. منى');
    });

    it('removes parenthetical roles cleanly', () => {
      expect(formatStaffDisplayName('أحمد كمال (المحاسب المالي)')).toBe('أحمد كمال');
      expect(formatStaffDisplayName('سارة إبراهيم (مكتب الاستقبال)')).toBe('سارة إبراهيم');
    });

    it('handles organizational names and short initials gracefully', () => {
      expect(formatStaffDisplayName('فريق التمريض الإكلينيكي')).toBe('فريق التمريض');
    });

    it('formats time range reliably in 12-hour format', () => {
      expect(formatTimeRange('09:00:00', '17:00:00')).toBe('09:00 ص – 05:00 م');
    });
  });
});
