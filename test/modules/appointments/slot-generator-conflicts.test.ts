import { describe, it, expect } from 'vitest';
import {
  generateAvailableSlots,
  toMinutes,
  type BookedInterval,
} from '../../../src/modules/appointments/domain/slot-generator';

describe('Slot Generator - Conflict Detection and Accommodation Diagnostics', () => {
  const windows = [{ fromTime: '09:00', toTime: '12:00' }];

  it('correctly diagnoses collision for 09:00 slot when a 30-min confirmed booking is at 09:15', () => {
    // Existing 30-min confirmed appointment at 09:15 (09:15 - 09:45)
    const booked: BookedInterval[] = [
      {
        id: 'HR-APP-2026-0001',
        patientId: 'PAT-001',
        patientName: 'أحمد محمود',
        serviceName: 'كشف استشاري',
        status: 'Scheduled',
        isConfirmed: true,
        startMinutes: toMinutes('09:15'), // 555
        endMinutes: toMinutes('09:45'),   // 585
      },
    ];

    // Generate slots for a 30-min service on a 15-min raster
    const slots = generateAvailableSlots(
      windows,
      30, // 30-minute consultation
      booked,
      new Map(),
      undefined,
      { rasterMinutes: 15, bufferMinutes: 0 }
    );

    // Find candidate slots
    const slot0900 = slots.find((s) => s.startTime === '09:00');
    const slot0915 = slots.find((s) => s.startTime === '09:15');
    const slot0930 = slots.find((s) => s.startTime === '09:30');
    const slot0945 = slots.find((s) => s.startTime === '09:45');

    expect(slot0900).toBeDefined();
    expect(slot0915).toBeDefined();
    expect(slot0930).toBeDefined();
    expect(slot0945).toBeDefined();

    // 1. Slot 09:00 (09:00 - 09:30) collides with 09:15 appointment for 15 mins
    expect(slot0900?.isAvailable).toBe(false);
    expect(slot0900?.canAccommodate).toBe(false);
    expect(slot0900?.hasConfirmedConflict).toBe(true);
    expect(slot0900?.conflicts.length).toBeGreaterThanOrEqual(1);
    expect(slot0900?.conflicts[0]).toMatchObject({
      patientName: 'أحمد محمود',
      patientId: 'PAT-001',
      isConfirmed: true,
      startTime: '09:15',
      endTime: '09:45',
      durationMinutes: 30,
    });
    expect(slot0900?.canAccommodateReason).toBeDefined();
    expect(slot0900?.reservedMinutes).toBe(15);

    // 2. Slot 09:15 is the exact reserved appointment (100% occupied & confirmed)
    expect(slot0915?.isAvailable).toBe(false);
    expect(slot0915?.status).toBe('reserved');
    expect(slot0915?.hasConfirmedConflict).toBe(true);
    expect(slot0915?.reservedMinutes).toBe(30);
    expect(slot0915?.reservedPercentage).toBe(100);

    // 3. Slot 09:30 (09:30 - 10:00) collides with the second half of 09:15-09:45
    expect(slot0930?.isAvailable).toBe(false);
    expect(slot0930?.canAccommodate).toBe(false);
    expect(slot0930?.conflicts.length).toBeGreaterThanOrEqual(1);

    // 4. Slot 09:45 (09:45 - 10:15) starts right as 09:45 appointment ends -> AVAILABLE
    expect(slot0945?.isAvailable).toBe(true);
    expect(slot0945?.conflicts.length).toBe(0);
    expect(slot0945?.status).toBe('available');
  });

  it('classifies 100% occupied slot as pending when the booking is unconfirmed', () => {
    // Existing 30-min unconfirmed appointment at 09:15 (09:15 - 09:45)
    const booked: BookedInterval[] = [
      {
        id: 'HR-APP-2026-0002',
        patientId: 'PAT-002',
        patientName: 'مريم علي',
        serviceName: 'متابعة تغذية',
        status: 'Scheduled',
        isConfirmed: false,
        startMinutes: toMinutes('09:15'),
        endMinutes: toMinutes('09:45'),
      },
    ];

    const slots = generateAvailableSlots(
      windows,
      30,
      booked,
      new Map(),
      undefined,
      { rasterMinutes: 15, bufferMinutes: 0 }
    );

    const slot0915 = slots.find((s) => s.startTime === '09:15');
    expect(slot0915).toBeDefined();
    expect(slot0915?.isAvailable).toBe(false);
    expect(slot0915?.status).toBe('pending');
    expect(slot0915?.hasConfirmedConflict).toBe(false);
    expect(slot0915?.conflicts[0].isConfirmed).toBe(false);
  });

  it('allows 09:00 slot to accommodate when requested duration is only 15 minutes', () => {
    const booked: BookedInterval[] = [
      {
        id: 'HR-APP-2026-0001',
        patientId: 'PAT-001',
        patientName: 'أحمد محمود',
        serviceName: 'كشف استشاري',
        status: 'Scheduled',
        isConfirmed: true,
        startMinutes: toMinutes('09:15'),
        endMinutes: toMinutes('09:45'),
      },
    ];

    // For a 15-minute quick follow-up:
    const slots = generateAvailableSlots(
      windows,
      15, // 15-min service
      booked,
      new Map(),
      undefined,
      { rasterMinutes: 15, bufferMinutes: 0 }
    );

    const slot0900 = slots.find((s) => s.startTime === '09:00');
    expect(slot0900).toBeDefined();
    // 09:00 - 09:15 fits cleanly before the 09:15 appointment starts!
    expect(slot0900?.isAvailable).toBe(true);
    expect(slot0900?.canAccommodate).toBe(true);
    expect(slot0900?.conflicts.length).toBe(0);
  });

  it('benchmarks conflict evaluation under 5ms', () => {
    const booked: BookedInterval[] = Array.from({ length: 15 }, (_, i) => ({
      id: `HR-APP-${i}`,
      patientId: `PAT-${i}`,
      patientName: `Patient ${i}`,
      serviceName: 'Consultation',
      status: 'Scheduled',
      isConfirmed: i % 2 === 0,
      startMinutes: 540 + i * 30,
      endMinutes: 570 + i * 30,
    }));

    const start = performance.now();
    for (let i = 0; i < 10; i++) {
      generateAvailableSlots(windows, 30, booked, new Map(), undefined, { rasterMinutes: 15 });
    }
    const elapsed = (performance.now() - start) / 10;
    expect(elapsed).toBeLessThan(5); // under 5ms
  });
});
