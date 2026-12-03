import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  isRedisAvailable: vi.fn(() => false),
  getRedisPublisher: vi.fn(),
  getRedisSubscriber: vi.fn(),
}));

vi.mock('@/lib/redis/circuit', () => ({
  isRedisAvailable: mocks.isRedisAvailable,
}));

vi.mock('@/lib/redis/client', () => ({
  getRedisPublisher: mocks.getRedisPublisher,
  getRedisSubscriber: mocks.getRedisSubscriber,
}));

import { NotificationSseBroker } from '../sse-broker';

describe('NotificationSseBroker Redis unavailability resilience', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isRedisAvailable.mockReturnValue(false);
  });

  it('dispatches local SSE events without subscribing or publishing to Redis when Redis is unavailable', async () => {
    const broker = new NotificationSseBroker(undefined, undefined, 'test-node');
    const received: unknown[] = [];

    const unsubscribe = broker.subscribe('user-1', (event) => {
      received.push(event);
    });

    await broker.publish('user-1', {
      type: 'HEARTBEAT',
      data: { timestamp: 12345 },
    } as never);

    expect(received).toHaveLength(1);
    expect(mocks.getRedisSubscriber).not.toHaveBeenCalled();
    expect(mocks.getRedisPublisher).not.toHaveBeenCalled();

    unsubscribe();
    expect(broker.getListenerCount('user-1')).toBe(0);
  });
});
