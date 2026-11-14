import { describe, it, expect } from 'vitest';
import { generateAvailableSlots, toMinutes } from '../src/modules/appointments/domain/slot-generator';

describe('Appointment Slots Generator (Clean Domain)', () => {
  const workingWindows = [{ fromTime: '10:00', toTime: '12:00' }];

  it('should generate equal length slots between start and end time', () => {
    const slots = generateAvailableSlots(
      workingWindows,
      30, // 30 minutes duration
      [],
      new Map()
    );

    expect(slots.length).toBe(4);
    expect(slots[0].startTime).toBe('10:00');
    expect(slots[0].endTime).toBe('10:30');
    expect(slots[0].isAvailable).toBe(true);

    expect(slots[3].startTime).toBe('11:30');
    expect(slots[3].endTime).toBe('12:00');
    expect(slots[3].isAvailable).toBe(true);
  });

  it('should mark booked intervals as unavailable', () => {
    const booked = [
      {
        id: 'appt-1',
        startMinutes: toMinutes('10:30'),
        endMinutes: toMinutes('11:00'),
        isConfirmed: true,
      },
    ];

    const slots = generateAvailableSlots(
      workingWindows,
      30,
      booked,
      new Map()
    );

    expect(slots.length).toBe(4);
    expect(slots[0].isAvailable).toBe(true); // 10:00
    expect(slots[1].isAvailable).toBe(false); // 10:30 is booked
    expect(slots[2].isAvailable).toBe(true); // 11:00
    expect(slots[3].isAvailable).toBe(true); // 11:30
  });

  it('should mark active leased/held slots as unavailable with hold timestamp', () => {
    const held = new Map<string, number>();
    const expiry = Date.now() + 90000;
    held.set('11:00', expiry);

    const slots = generateAvailableSlots(
      workingWindows,
      30,
      [],
      held
    );

    const slot1100 = slots.find((s) => s.startTime === '11:00');
    expect(slot1100).toBeDefined();
    expect(slot1100?.isAvailable).toBe(false);
    expect(slot1100?.isHeld).toBe(true);
    expect(slot1100?.holdExpiresAt).toBe(expiry);
  });

  it('should throw an error for non-positive duration', () => {
    expect(() =>
      generateAvailableSlots(workingWindows, 0, [], new Map())
    ).toThrow('serviceDuration must be positive');
  });

  it('should guarantee strictly monotonic chronological ordering across split day/night shifts', () => {
    // Dr. Mahmoud's schedule with split daytime (09:00-13:00) and dawn duty (01:00-05:00)
    const splitWindows = [
      { fromTime: '09:00', toTime: '13:00', periodIndex: 0, periodName: 'دوام رئيسي' },
      { fromTime: '01:00', toTime: '05:00', periodIndex: 1, periodName: 'وردية ليلية' },
    ];

    const slots = generateAvailableSlots(splitWindows, 30, [], new Map());

    expect(slots.length).toBe(16); // 8 slots in night (01:00-05:00) + 8 slots in day (09:00-13:00)

    // Check strict monotonicity
    for (let i = 0; i < slots.length - 1; i++) {
      const current = slots[i].startTime;
      const next = slots[i + 1].startTime;
      expect(current.localeCompare(next)).toBeLessThan(0);
    }

    // Verify dawn slots precede daytime slots chronologically
    expect(slots[0].startTime).toBe('01:00');
    expect(slots[7].startTime).toBe('04:30');
    expect(slots[8].startTime).toBe('09:00');
    expect(slots[15].startTime).toBe('12:30');

    // Verify no backwards jump from 12:30/12:45 to 01:00
    const slotTimes = slots.map((s) => s.startTime);
    const index0900 = slotTimes.indexOf('09:00');
    const index0100 = slotTimes.indexOf('01:00');
    expect(index0100).toBeLessThan(index0900);
  });
});
