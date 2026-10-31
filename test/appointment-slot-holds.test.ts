import { describe, it, expect, vi, beforeEach } from 'vitest';

// In-memory Redis mock
const store = new Map<string, string>();

vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: vi.fn(async (key: string) => store.get(key) || null),
    set: vi.fn(async (key: string, val: string, _ex?: string, _ttl?: number, nx?: string) => {
      if (nx === 'NX' && store.has(key)) return null;
      store.set(key, val);
      return 'OK';
    }),
    del: vi.fn(async (key: string) => {
      store.delete(key);
      return 1;
    }),
    scan: vi.fn(async (cursor: string, _match: string, pattern: string) => {
      if (cursor !== '0') return ['0', []];
      const prefix = pattern.replace('*', '');
      const matched = Array.from(store.keys()).filter((k) => k.startsWith(prefix));
      return ['0', matched];
    }),
    mget: vi.fn(async (...keys: string[]) => keys.map((k) => store.get(k) || null)),
    incr: vi.fn(async (key: string) => {
      const cur = Number(store.get(key) || 0) + 1;
      store.set(key, String(cur));
      return cur;
    }),
    expire: vi.fn(async () => 1),
  },
}));

import {
  acquireSlotHold,
  releaseSlotHold,
  getActiveHolds,
  getActiveHoldIntervals,
} from '../src/modules/appointments/infrastructure/queue.cache';

describe('Duration-Aware Redis Slot Holds', () => {
  const practitionerId = 'PRAC-001';
  const date = '2026-11-01';

  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
  });

  it('acquires slot hold with startMinutes and endMinutes stored in payload', async () => {
    const success = await acquireSlotHold(
      practitionerId,
      date,
      '10:00',
      90,
      'patient@test.com',
      45 // 45-minute service
    );

    expect(success).toBe(true);

    const raw = store.get(`slot-hold:${practitionerId}:${date}:10:00`);
    expect(raw).toBeDefined();

    const parsed = JSON.parse(raw!);
    expect(parsed.holderId).toBe('patient@test.com');
    expect(parsed.startMinutes).toBe(600); // 10 * 60
    expect(parsed.endMinutes).toBe(645);   // 600 + 45
    expect(parsed.expiry).toBeGreaterThan(Date.now());
  });

  it('allows re-entrant hold renewal for the same holderId with updated duration', async () => {
    await acquireSlotHold(practitionerId, date, '10:00', 90, 'patient@test.com', 30);
    const renewed = await acquireSlotHold(practitionerId, date, '10:00', 90, 'patient@test.com', 45);

    expect(renewed).toBe(true);
    const parsed = JSON.parse(store.get(`slot-hold:${practitionerId}:${date}:10:00`)!);
    expect(parsed.endMinutes).toBe(645);
  });

  it('rejects acquisition if held by someone else', async () => {
    await acquireSlotHold(practitionerId, date, '10:00', 90, 'first@test.com', 30);
    const second = await acquireSlotHold(practitionerId, date, '10:00', 90, 'other@test.com', 30);

    expect(second).toBe(false);
  });

  it('returns duration-aware intervals in getActiveHoldIntervals', async () => {
    await acquireSlotHold(practitionerId, date, '10:00', 90, 'patient1@test.com', 45);
    await acquireSlotHold(practitionerId, date, '11:00', 90, 'patient2@test.com', 60);

    const intervals = await getActiveHoldIntervals(practitionerId, date);
    expect(intervals.length).toBe(2);

    expect(intervals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          startMinutes: 600,
          endMinutes: 645,
          holderId: 'patient1@test.com',
        }),
        expect.objectContaining({
          startMinutes: 660,
          endMinutes: 720,
          holderId: 'patient2@test.com',
        }),
      ])
    );
  });

  it('releases hold correctly when requested by owner', async () => {
    await acquireSlotHold(practitionerId, date, '10:00', 90, 'patient@test.com', 30);
    await releaseSlotHold(practitionerId, date, '10:00', 'patient@test.com');

    expect(store.has(`slot-hold:${practitionerId}:${date}:10:00`)).toBe(false);
  });
});
