import { describe, it, expect } from 'vitest';
import {
  generateAvailableSlots,
  intervalsOverlap,
  toMinutes,
  toHHmm,
} from '../src/modules/appointments/domain/slot-generator';
import { resolveEffectiveDuration } from '../src/modules/appointments/domain/duration-resolver';
import { computeQueuePosition } from '../src/modules/appointments/domain/queue-calculator';
import { ServiceConfigurationError } from '../src/lib/errors';
import type { CatalogItem, PractitionerOverride } from '../src/modules/catalog/types';

describe('Service-Driven Slot Generator', () => {
  const windows = [{ fromTime: '10:00', toTime: '13:00' }];

  it('correctly converts between HH:mm and minutes', () => {
    expect(toMinutes('10:30')).toBe(630);
    expect(toHHmm(630)).toBe('10:30');
    expect(toHHmm(0)).toBe('00:00');
  });

  it('detects duration-aware overlaps correctly', () => {
    // 60-minute booking from 10:00 to 11:00 (600 to 660)
    const existing = { startMinutes: 600, endMinutes: 660 };

    // Candidate 10:30 to 11:00 (630 to 660) -> OVERLAPS
    expect(intervalsOverlap(630, 660, existing)).toBe(true);

    // Candidate 09:30 to 10:00 (570 to 600) -> TOUCHES BOUNDARY, NOT OVERLAP
    expect(intervalsOverlap(570, 600, existing)).toBe(false);

    // Candidate 11:00 to 11:30 (660 to 690) -> TOUCHES BOUNDARY, NOT OVERLAP
    expect(intervalsOverlap(660, 690, existing)).toBe(false);

    // Candidate 11:30 to 12:00 (690 to 720) -> COMPLETELY OUTSIDE
    expect(intervalsOverlap(690, 720, existing)).toBe(false);
  });

  it('generates slots based on service duration (e.g. 45-minute service)', () => {
    const slots = generateAvailableSlots(windows, 45, [], new Map());

    // 10:00 to 13:00 is 180 min -> 45 min slots: 10:00, 10:45, 11:30, 12:15 = 4 slots
    expect(slots.length).toBe(4);
    expect(slots[0]).toMatchObject({
      startTime: '10:00',
      endTime: '10:45',
      durationMinutes: 45,
      isAvailable: true,
      isHeld: false,
    });
    expect(slots[3]).toMatchObject({
      startTime: '12:15',
      endTime: '13:00',
      durationMinutes: 45,
      isAvailable: true,
    });
  });

  it('blocks slots that overlap with an existing 60-min booking even when slot is 30-min', () => {
    // Existing 60-minute appointment at 10:00 (10:00-11:00)
    const booked = [{ startMinutes: 600, endMinutes: 660 }];
    const slots = generateAvailableSlots(windows, 30, booked, new Map());

    // 10:00 (600-630) is overlapping -> unavailable
    expect(slots.find((s) => s.startTime === '10:00')?.isAvailable).toBe(false);
    // 10:30 (630-660) is overlapping with 10:00-11:00 -> unavailable!
    expect(slots.find((s) => s.startTime === '10:30')?.isAvailable).toBe(false);
    // 11:00 (660-690) touches boundary -> AVAILABLE!
    expect(slots.find((s) => s.startTime === '11:00')?.isAvailable).toBe(true);
  });

  it('marks active Redis holds as unavailable', () => {
    const held = new Map<string, number>();
    held.set('10:30', Date.now() + 60000);

    const slots = generateAvailableSlots(windows, 30, [], held);
    const slot1030 = slots.find((s) => s.startTime === '10:30');

    expect(slot1030?.isAvailable).toBe(false);
    expect(slot1030?.isHeld).toBe(true);
    expect(slot1030?.holdExpiresAt).toBeGreaterThan(Date.now());
  });

  it('skips past slots when nowMinutes is passed', () => {
    // Current time is 10:40 (640 min)
    const slots = generateAvailableSlots(windows, 30, [], new Map(), 640);

    // Starts from next aligned slot: 11:00 (660 min)
    expect(slots[0].startTime).toBe('11:00');
  });

  it('supports multiple working windows (e.g. morning and evening shifts)', () => {
    const multiWindows = [
      { fromTime: '09:00', toTime: '11:00' },
      { fromTime: '16:00', toTime: '18:00' },
    ];
    const slots = generateAvailableSlots(multiWindows, 60, [], new Map());

    expect(slots.length).toBe(4);
    expect(slots.map((s) => s.startTime)).toEqual(['09:00', '10:00', '16:00', '17:00']);
  });

  it('steps cursor by rasterMinutes when specified (e.g. 15m raster with 45m duration)', () => {
    // 10:00 to 12:00 = 120 mins. 45-min service on 15-min raster.
    const slots = generateAvailableSlots(windows, 45, [], new Map(), undefined, {
      rasterMinutes: 15,
    });

    // Slots: 10:00, 10:15, 10:30, 10:45, 11:00, 11:15, 11:30, 11:45, 12:00, 12:15 (last slot ending at 13:00)
    expect(slots[0].startTime).toBe('10:00');
    expect(slots[0].endTime).toBe('10:45');
    expect(slots[1].startTime).toBe('10:15');
    expect(slots[1].endTime).toBe('11:00');
    const lastSlot = slots[slots.length - 1];
    expect(lastSlot.startTime).toBe('12:15');
    expect(lastSlot.endTime).toBe('13:00');
  });

  it('respects bufferMinutes between appointments', () => {
    // Existing 30-min booking at 10:00 (10:00-10:30) with 10-min buffer required
    const booked = [{ startMinutes: 600, endMinutes: 630 }];
    const slots = generateAvailableSlots(windows, 30, booked, new Map(), undefined, {
      bufferMinutes: 10,
      rasterMinutes: 15,
    });

    // 10:00 is booked -> unavailable
    expect(slots.find((s) => s.startTime === '10:00')?.isAvailable).toBe(false);
    // 10:15 is inside booking -> unavailable
    expect(slots.find((s) => s.startTime === '10:15')?.isAvailable).toBe(false);
    // 10:30 ends at 10:30, but buffer requires gap until 10:40 -> unavailable!
    expect(slots.find((s) => s.startTime === '10:30')?.isAvailable).toBe(false);
    // 10:45 starts after 10:40 -> AVAILABLE!
    expect(slots.find((s) => s.startTime === '10:45')?.isAvailable).toBe(true);
  });

  it('respects leadTimeMinutes for current day bookings', () => {
    // Current time is 10:00 (600 min), lead time is 30 min -> earliest allowed is 10:30
    const slots = generateAvailableSlots(windows, 30, [], new Map(), 600, {
      leadTimeMinutes: 30,
      rasterMinutes: 15,
    });

    expect(slots[0].startTime).toBe('10:30');
  });

  it('blocks slots that overlap duration-aware hold intervals', () => {
    // Hold interval from 10:00 to 10:45
    const heldIntervals = [
      { startMinutes: 600, endMinutes: 645, expiresAt: Date.now() + 60000, holderId: 'p1' },
    ];
    const slots = generateAvailableSlots(windows, 30, [], new Map(), undefined, {
      heldIntervals,
      rasterMinutes: 15,
    });

    // 10:00 (600-630) -> held
    expect(slots.find((s) => s.startTime === '10:00')?.isHeld).toBe(true);
    expect(slots.find((s) => s.startTime === '10:00')?.isAvailable).toBe(false);
    // 10:15 (615-645) -> held
    expect(slots.find((s) => s.startTime === '10:15')?.isHeld).toBe(true);
    // 10:30 (630-660) -> overlaps until 645 -> held
    expect(slots.find((s) => s.startTime === '10:30')?.isHeld).toBe(true);
    // 10:45 (645-715) -> touches boundary at 645 -> NOT held!
    expect(slots.find((s) => s.startTime === '10:45')?.isHeld).toBe(false);
    expect(slots.find((s) => s.startTime === '10:45')?.isAvailable).toBe(true);
  });
});

describe('Duration Resolver', () => {
  const baseItem: CatalogItem = {
    id: 'ITEM-CONSULT',
    item_code: 'CONSULT',
    item_name: 'General Consultation',
    item_group: 'Services',
    standard_rate_egp: 500,
    standard_rate_usd: 20,
    duration_minutes: 30,
    is_active: true,
    service_type: 'consultation',
    is_subscription_package: false,
  };

  it('prioritizes practitioner override over item default', () => {
    const override: PractitionerOverride = {
      id: 'OVR-1',
      practitioner_id: 'PRAC-001',
      item_id: 'ITEM-CONSULT',
      custom_duration_minutes: 45,
    };

    const resolved = resolveEffectiveDuration(baseItem, override, 20);
    expect(resolved.durationMinutes).toBe(45);
    expect(resolved.source).toBe('practitioner_override');
    expect(resolved.hasOverride).toBe(true);
  });

  it('falls back to item duration when no override exists', () => {
    const resolved = resolveEffectiveDuration(baseItem, undefined, 20);
    expect(resolved.durationMinutes).toBe(30);
    expect(resolved.source).toBe('catalog_item');
    expect(resolved.hasOverride).toBe(false);
  });

  it('falls back to appointment type default when item duration is 0', () => {
    const itemWithoutDuration = { ...baseItem, duration_minutes: 0 };
    const resolved = resolveEffectiveDuration(itemWithoutDuration, undefined, 25);
    expect(resolved.durationMinutes).toBe(25);
    expect(resolved.source).toBe('appointment_type');
    expect(resolved.hasOverride).toBe(false);
  });

  it('throws ServiceConfigurationError when all sources are missing or zero', () => {
    const itemWithoutDuration = { ...baseItem, duration_minutes: 0 };
    expect(() =>
      resolveEffectiveDuration(itemWithoutDuration, undefined, undefined)
    ).toThrow(ServiceConfigurationError);
  });
});

describe('Queue Calculator', () => {
  it('calculates high confidence estimated start time for ranks 1-5', () => {
    const pos = computeQueuePosition(2, '10:00', 0, 15, 10);
    expect(pos.waitingRank).toBe(2);
    expect(pos.confidenceLevel).toBe('high');
    expect(pos.estimatedStartTime).toBe('10:00');
  });

  it('adjusts estimated start time when doctor is delayed', () => {
    const pos = computeQueuePosition(1, '10:00', 25, 15, 10);
    expect(pos.confidenceLevel).toBe('low'); // delayed lowers confidence
    expect(pos.estimatedStartTime).toBe('10:25');
  });

  it('marks low confidence and omits estimated start time for rank > 5', () => {
    const pos = computeQueuePosition(7, '12:00', 0, 15, 10);
    expect(pos.confidenceLevel).toBe('low');
    expect(pos.estimatedStartTime).toBeUndefined();
  });
});
