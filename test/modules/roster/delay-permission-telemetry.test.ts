import { describe, it, expect } from 'vitest';
import { calculatePunctualityScore } from '@/modules/appointments/domain/doctor-duty-calculator';
import { generateAvailableSlots } from '@/modules/appointments/domain/slot-generator';

describe('Delay Permission & Telemetry Pacing', () => {
  it('honors approved delay permission in punctuality score', () => {
    // Normal start: 10:00. Arrived at 11:00. Without permission -> delay penalty
    const unexcused = calculatePunctualityScore('10:00', '11:00');
    expect(unexcused).toBeLessThan(100);

    // With approved delay permission to 11:15 -> arrived at 11:00 is on-time (100%)
    const excused = calculatePunctualityScore('10:00', '11:00', '11:15');
    expect(excused).toBe(100);
  });

  it('suppresses slot availability before approved delay time', () => {
    const windows = [{ fromTime: '10:00', toTime: '13:00' }];
    // Doctor permitted to arrive at 11:00 (660 minutes)
    const slots = generateAvailableSlots(windows, 30, [], new Map(), undefined, {
      approvedDelayMinutes: 660, // 11:00
    });

    const slot1000 = slots.find((s) => s.startTime === '10:00');
    const slot1030 = slots.find((s) => s.startTime === '10:30');
    const slot1100 = slots.find((s) => s.startTime === '11:00');

    expect(slot1000?.isAvailable).toBe(false);
    expect(slot1000?.status).toBe('delayed_start');

    expect(slot1030?.isAvailable).toBe(false);
    expect(slot1030?.status).toBe('delayed_start');

    expect(slot1100?.isAvailable).toBe(true);
    expect(slot1100?.status).toBe('available');
  });
});
