import { describe, it, expect } from 'vitest';
import { COMMUNICATION_QUEUES } from '@/config/communications';
import { Queue } from 'bullmq';

describe('COMMUNICATION_QUEUES configuration & BullMQ compliance', () => {
  it('should not contain any colon characters in queue names', () => {
    for (const [key, queueName] of Object.entries(COMMUNICATION_QUEUES)) {
      expect(queueName, `Queue ${key} contains forbidden colon`).not.toContain(':');
    }
  });

  it('should define expected hyphenated queue identifiers', () => {
    expect(COMMUNICATION_QUEUES.immediate).toBe('comm-immediate');
    expect(COMMUNICATION_QUEUES.standard).toBe('comm-standard');
    expect(COMMUNICATION_QUEUES.batch).toBe('comm-batch');
    expect(COMMUNICATION_QUEUES.dlq).toBe('comm-dlq');
  });

  it('should allow BullMQ Queue instantiation without throwing colon error', () => {
    const fakeConnection = { host: '127.0.0.1', port: 6379, lazyConnect: true };

    for (const [key, queueName] of Object.entries(COMMUNICATION_QUEUES)) {
      expect(() => {
        const q = new Queue(queueName, { connection: fakeConnection });
        // Clean up connection without attempting network
        q.close();
      }, `Queue ${key} (${queueName}) threw an error during construction`).not.toThrow();
    }
  });
});
