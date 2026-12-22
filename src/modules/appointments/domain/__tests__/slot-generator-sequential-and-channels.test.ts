import { describe, it, expect } from 'vitest';
import {
  generateAvailableSlots,
  toMinutes,
  type BookedInterval,
} from '../slot-generator';
import { resolveEffectiveWindowsForChannel } from '../channel-policy-guard';
import type { WorkingWindow } from '../../infrastructure/schedule.repo';

describe('channel window projection and sequential slot generation', () => {
  const mixedWindows: WorkingWindow[] = [
    {
      fromTime: '09:00',
      toTime: '13:00',
      periodIndex: 0,
      periodName: 'صباحي - دور تسلسلي',
      bookingMode: 'sequential',
      maxSequentialCapacity: 15,
      onlineAccess: 'staff_only',
    },
    {
      fromTime: '13:00',
      toTime: '20:00',
      periodIndex: 1,
      periodName: 'مسائي - مواعيد',
      bookingMode: 'time_slotted',
      onlineAccess: 'custom_window',
      onlineFromTime: '15:00',
      onlineToTime: '17:00',
    },
  ];

  it('keeps full periods for staff and filters/clips periods for patient_portal and public', () => {
    const staffWindows = resolveEffectiveWindowsForChannel(mixedWindows, 'staff');
    expect(staffWindows).toHaveLength(2);
    expect(staffWindows[1].fromTime).toBe('13:00');
    expect(staffWindows[1].toTime).toBe('20:00');

    for (const channel of ['patient_portal', 'public'] as const) {
      const onlineWindows = resolveEffectiveWindowsForChannel(mixedWindows, channel);
      expect(onlineWindows).toHaveLength(1);
      expect(onlineWindows[0].periodIndex).toBe(1);
      expect(onlineWindows[0].fromTime).toBe('15:00');
      expect(onlineWindows[0].toTime).toBe('17:00');
      expect(onlineWindows[0].parentFromTime).toBe('13:00');
      expect(onlineWindows[0].parentToTime).toBe('20:00');
    }
  });

  it('generates mixed sequential card + time-slotted grid without cross-period bleed', () => {
    const booked: BookedInterval[] = [
      {
        startMinutes: toMinutes('12:30'),
        endMinutes: toMinutes('13:15'), // Even if tagged sequential in period 0, must not block period 1
        bookingMode: 'sequential',
        periodIndex: 0,
        sequentialTurnNumber: 1,
      },
    ];

    const slots = generateAvailableSlots(mixedWindows, 30, booked, new Map(), undefined, {
      bookingChannel: 'staff',
    });

    const seqSlot = slots.find((s) => s.bookingMode === 'sequential');
    expect(seqSlot).toBeDefined();
    expect(seqSlot?.sequentialTurnNumber).toBe(2);
    expect(seqSlot?.remainingCapacity).toBe(14);
    expect(seqSlot?.maxCapacity).toBe(15);

    const period1FirstSlot = slots.find(
      (s) => s.bookingMode === 'time_slotted' && s.startTime === '13:00'
    );
    expect(period1FirstSlot?.isAvailable).toBe(true);
  });

  it('bounds onlineMaxCapacity by total remaining capacity when offline bookings fill most spots', () => {
    const seqWindow: WorkingWindow[] = [
      {
        fromTime: '10:00',
        toTime: '14:00',
        periodIndex: 0,
        periodName: 'عيادة الدور',
        bookingMode: 'sequential',
        maxSequentialCapacity: 10,
        onlineAccess: 'custom_window',
        onlineFromTime: '11:00',
        onlineToTime: '13:00',
        onlineMaxCapacity: 6,
      },
    ];

    const effectiveOnline = resolveEffectiveWindowsForChannel(seqWindow, 'public');
    // 8 staff bookings -> only 2 total spots left, even though 0 online bookings exist
    const booked: BookedInterval[] = Array.from({ length: 8 }, (_, idx) => ({
      startMinutes: toMinutes('10:00') + idx * 15,
      endMinutes: toMinutes('10:30') + idx * 15,
      bookingMode: 'sequential',
      periodIndex: 0,
      sequentialTurnNumber: idx + 1,
      bookingChannel: 'staff',
    }));

    const slots = generateAvailableSlots(effectiveOnline, 30, booked, new Map(), undefined, {
      bookingChannel: 'public',
    });

    expect(slots).toHaveLength(1);
    expect(slots[0].remainingCapacity).toBe(2);
    expect(slots[0].onlineQuotaRemaining).toBe(6);
    expect(slots[0].sequentialTurnNumber).toBe(9);
  });

  it('advances sequential estimated time past breaks and disables past-cutoff periods today', () => {
    const seqWindow: WorkingWindow[] = [
      {
        fromTime: '09:00',
        toTime: '12:00',
        periodIndex: 0,
        bookingMode: 'sequential',
        maxSequentialCapacity: 10,
        onlineAccess: 'all_hours',
      },
    ];

    const withBreak = generateAvailableSlots(seqWindow, 30, [], new Map(), undefined, {
      bookingChannel: 'staff',
      breaks: [
        {
          id: 'brk-1',
          practitionerId: 'DOC-1',
          breakFrom: '09:00',
          breakTo: '09:45',
          everyDay: true,
          reason: 'جولة',
        },
      ],
    });
    expect(withBreak[0].startTime).toBe('09:45');
    expect(withBreak[0].isAvailable).toBe(true);

    // 11:40 + 30m lead time = 12:10 >= 12:00 -> disabled
    const pastCutoff = generateAvailableSlots(seqWindow, 30, [], new Map(), 11 * 60 + 40, {
      bookingChannel: 'public',
      leadTimeMinutes: 30,
    });
    expect(pastCutoff[0].isAvailable).toBe(false);
    expect(pastCutoff[0].status).toBe('disabled');
  });
});
