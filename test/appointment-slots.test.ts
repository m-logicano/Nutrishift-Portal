import { describe, it, expect } from 'vitest';
import { generateDailySlots } from '../src/modules/appointments/slots';

describe('Appointment Slots Generator', () => {
  const practitionerId = 'PRAC-001';
  const date = '2026-11-01';

  it('should generate equal length slots between start and end time', () => {
    const slots = generateDailySlots({
      scheduleStart: '10:00',
      scheduleEnd: '12:00',
      durationMinutes: 30,
      bookedSlots: [],
      leasedSlots: new Map(),
      date,
      practitionerId,
    });

    expect(slots.length).toBe(4);
    expect(slots[0].startTime).toContain('10:00');
    expect(slots[0].endTime).toContain('10:30');
    expect(slots[0].isAvailable).toBe(true);

    expect(slots[3].startTime).toContain('11:30');
    expect(slots[3].endTime).toContain('12:00');
    expect(slots[3].isAvailable).toBe(true);
  });

  it('should mark booked slots as unavailable', () => {
    const slots = generateDailySlots({
      scheduleStart: '10:00',
      scheduleEnd: '11:30',
      durationMinutes: 30,
      bookedSlots: ['10:30'],
      leasedSlots: new Map(),
      date,
      practitionerId,
    });

    expect(slots.length).toBe(3);
    expect(slots[0].isAvailable).toBe(true);
    expect(slots[1].isAvailable).toBe(false); // 10:30 is booked
    expect(slots[2].isAvailable).toBe(true);
  });

  it('should mark active leased slots as unavailable with hold timestamp', () => {
    const leased = new Map<string, number>();
    const expiry = Date.now() + 90000;
    leased.set('11:00', expiry);

    const slots = generateDailySlots({
      scheduleStart: '10:00',
      scheduleEnd: '11:30',
      durationMinutes: 30,
      bookedSlots: [],
      leasedSlots: leased,
      date,
      practitionerId,
    });

    expect(slots[2].isAvailable).toBe(false);
    expect(slots[2].holdExpiresAt).toBe(expiry);
  });

  it('should throw an error for invalid schedule bounds', () => {
    expect(() =>
      generateDailySlots({
        scheduleStart: '14:00',
        scheduleEnd: '10:00',
        durationMinutes: 30,
        bookedSlots: [],
        leasedSlots: new Map(),
        date,
        practitionerId,
      })
    ).toThrow('Invalid schedule boundaries');
  });
});
