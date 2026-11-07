import { describe, it, expect } from 'vitest';
import {
  generateAvailableSlots,
  toMinutes,
  type BookedInterval,
} from '../../../src/modules/appointments/domain/slot-generator';

describe('Slot Status & Color-Coding Classification (US2 Parity)', () => {
  const windows = [{ fromTime: '09:00', toTime: '12:00' }];

  it('classifies completely open slots as available with 0% reserved', () => {
    const booked: BookedInterval[] = [];
    const slots = generateAvailableSlots(
      windows,
      30,
      booked,
      new Map(),
      undefined,
      { rasterMinutes: 15, bufferMinutes: 0 }
    );

    expect(slots.length).toBeGreaterThan(0);
    const firstSlot = slots[0];
    expect(firstSlot.status).toBe('available');
    expect(firstSlot.reservedMinutes).toBe(0);
    expect(firstSlot.reservedPercentage).toBe(0);
    expect(firstSlot.isAvailable).toBe(true);
    expect(firstSlot.canAccommodate).toBe(true);
  });

  it('classifies partially reserved slot when an appointment occupies a portion of the raster slot', () => {
    // Appointment from 09:15 to 09:45 (30 mins)
    // 09:00 slot (duration 30m, raster 15m) overlaps from 09:15 to 09:30 (15 occupied mins out of 30)
    const booked: BookedInterval[] = [
      {
        id: 'APP-001',
        patientId: 'PAT-001',
        patientName: 'Ahmed Ali',
        serviceName: 'Diet Consultation',
        status: 'Scheduled',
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
    const slot0900 = slots.find((s) => s.startTime === '09:00');

    expect(slot0900).toBeDefined();
    expect(slot0900?.status).toBe('partially_reserved');
    expect(slot0900?.reservedMinutes).toBe(15);
    expect(slot0900?.reservedPercentage).toBe(50);
    expect(slot0900?.conflicts).toHaveLength(1);
    expect(slot0900?.conflicts[0].durationMinutes).toBe(30);
  });

  it('classifies completely occupied slot as reserved with 100% reserved when confirmed', () => {
    // Appointment from 09:00 to 09:30 exactly covering 09:00 slot
    const booked: BookedInterval[] = [
      {
        id: 'APP-002',
        patientId: 'PAT-002',
        patientName: 'Sara Hassan',
        serviceName: 'Follow Up',
        status: 'Scheduled',
        isConfirmed: true,
        startMinutes: toMinutes('09:00'),
        endMinutes: toMinutes('09:30'),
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
    const slot0900 = slots.find((s) => s.startTime === '09:00');

    expect(slot0900).toBeDefined();
    expect(slot0900?.status).toBe('reserved');
    expect(slot0900?.reservedMinutes).toBe(30);
    expect(slot0900?.reservedPercentage).toBe(100);
    expect(slot0900?.isAvailable).toBe(false);
  });

  it('classifies completely occupied slot as pending with 100% reserved when unconfirmed', () => {
    const booked: BookedInterval[] = [
      {
        id: 'APP-003',
        patientId: 'PAT-003',
        patientName: 'Sara Hassan',
        serviceName: 'Follow Up',
        status: 'Scheduled',
        isConfirmed: false,
        startMinutes: toMinutes('09:00'),
        endMinutes: toMinutes('09:30'),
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
    const slot0900 = slots.find((s) => s.startTime === '09:00');

    expect(slot0900).toBeDefined();
    expect(slot0900?.status).toBe('pending');
    expect(slot0900?.reservedMinutes).toBe(30);
    expect(slot0900?.reservedPercentage).toBe(100);
    expect(slot0900?.isAvailable).toBe(false);
  });

  it('classifies slot as held when an active lease exists', () => {
    const futureExpiryMs = Date.now() + 600000;
    const activeLeases = new Map<string, number>();
    activeLeases.set('09:30', futureExpiryMs);

    const slots = generateAvailableSlots(
      windows,
      30,
      [],
      activeLeases,
      undefined,
      { rasterMinutes: 15, bufferMinutes: 0 }
    );
    const slot0930 = slots.find((s) => s.startTime === '09:30');

    expect(slot0930).toBeDefined();
    expect(slot0930?.status).toBe('held');
    expect(slot0930?.isAvailable).toBe(false);
    expect(slot0930?.holdExpiresAt).toBe(futureExpiryMs);
  });

  it('classifies slot as reserved (not partially_reserved) when blocked solely by turnaround buffer', () => {
    // Appointment from 09:00 to 09:30
    const booked: BookedInterval[] = [
      {
        id: 'APP-BUF-1',
        patientId: 'PAT-BUF-1',
        patientName: 'Kareem Tarek',
        serviceName: 'Consultation',
        status: 'Scheduled',
        isConfirmed: true,
        startMinutes: toMinutes('09:00'),
        endMinutes: toMinutes('09:30'),
      },
    ];

    // Candidate starting immediately at 09:30 with 15-minute buffer requirement
    const slots = generateAvailableSlots(
      windows,
      30,
      booked,
      new Map(),
      undefined,
      { rasterMinutes: 15, bufferMinutes: 15 }
    );

    const slot0930 = slots.find((s) => s.startTime === '09:30');
    expect(slot0930).toBeDefined();
    // Because physical overlap is 0 minutes but buffer conflict blocks it:
    expect(slot0930?.reservedMinutes).toBe(0);
    expect(slot0930?.reservedPercentage).toBe(0);
    expect(slot0930?.status).toBe('reserved');
    expect(slot0930?.isAvailable).toBe(false);
    expect(slot0930?.canAccommodate).toBe(false);
  });
});
