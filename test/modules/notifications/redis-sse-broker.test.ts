import { describe, it, expect, afterAll } from 'vitest';
import Redis from 'ioredis';
import { NotificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';
import type { InAppStreamEvent } from '../../../specs/017-omnichannel-notifications/contracts/in-app-stream.contract';

const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

describe('Distributed Multi-Instance Redis SSE Bridge (Phase 9)', () => {
  // Setup isolated Redis clients to simulate multiple application pods
  const nodeAPublisher = new Redis(REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 3 });
  const nodeASubscriber = new Redis(REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: null });

  const nodeBPublisher = new Redis(REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 3 });
  const nodeBSubscriber = new Redis(REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: null });

  const brokerNodeA = new NotificationSseBroker(nodeAPublisher, nodeASubscriber, 'node_pod_a');
  const brokerNodeB = new NotificationSseBroker(nodeBPublisher, nodeBSubscriber, 'node_pod_b');

  afterAll(async () => {
    await brokerNodeA.close();
    await brokerNodeB.close();
    nodeAPublisher.disconnect();
    nodeASubscriber.disconnect();
    nodeBPublisher.disconnect();
    nodeBSubscriber.disconnect();
  });

  it('delivers events across nodes: Node A publishes, Node B subscriber receives', async () => {
    const testUserId = `patient_multi_${Date.now()}`;
    const receivedOnNodeB: InAppStreamEvent[] = [];

    // Client connects to Node B
    const unsubscribeB = brokerNodeB.subscribe(testUserId, (event) => {
      receivedOnNodeB.push(event);
    });

    // Allow Redis subscribe handshake
    await new Promise((resolve) => setTimeout(resolve, 50));

    const sampleEvent: InAppStreamEvent = {
      type: 'NOTIFICATION_RECEIVED',
      data: {
        id: 'notif_cross_node_1',
        category: 'appointment',
        priority: 'high',
        title: 'Cross-Pod Appointment Reminder',
        message: 'Your nutritionist session starts in 15 minutes.',
        actionUrl: '/portal/appointments/456',
        createdAt: '2026-11-05 01:10:00',
        isRead: false,
      },
    };

    // Node A (where background job or API executed) publishes the event
    await brokerNodeA.publish(testUserId, sampleEvent);

    // Wait for Redis Pub/Sub transmission to Node B
    await new Promise((resolve) => setTimeout(resolve, 80));

    expect(receivedOnNodeB.length).toBe(1);
    expect(receivedOnNodeB[0].type).toBe('NOTIFICATION_RECEIVED');
    if (receivedOnNodeB[0].type === 'NOTIFICATION_RECEIVED') {
      expect(receivedOnNodeB[0].data.id).toBe('notif_cross_node_1');
      expect(receivedOnNodeB[0].data.title).toBe('Cross-Pod Appointment Reminder');
    }

    unsubscribeB();
  });

  it('prevents event echo and duplicate delivery on publishing node', async () => {
    const testUserId = `doctor_echo_${Date.now()}`;
    const receivedOnNodeA: InAppStreamEvent[] = [];

    // Client connects to Node A
    const unsubscribeA = brokerNodeA.subscribe(testUserId, (event) => {
      receivedOnNodeA.push(event);
    });

    await new Promise((resolve) => setTimeout(resolve, 50));

    const sampleEvent: InAppStreamEvent = {
      type: 'UNREAD_COUNT_CHANGED',
      count: 5,
    };

    // Node A publishes the event
    await brokerNodeA.publish(testUserId, sampleEvent);

    // Wait to ensure Redis loopback would have arrived
    await new Promise((resolve) => setTimeout(resolve, 100));

    // The listener on Node A should have received the event EXACTLY ONCE (no echo from Redis loopback)
    expect(receivedOnNodeA.length).toBe(1);
    expect(receivedOnNodeA[0].type).toBe('UNREAD_COUNT_CHANGED');
    if (receivedOnNodeA[0].type === 'UNREAD_COUNT_CHANGED') {
      expect(receivedOnNodeA[0].count).toBe(5);
    }

    unsubscribeA();
  });

  it('manages channel reference counting across multiple subscribers for the same user', async () => {
    const testUserId = `nurse_refcount_${Date.now()}`;
    const receivedTab1: InAppStreamEvent[] = [];
    const receivedTab2: InAppStreamEvent[] = [];

    // Two active browser tabs for same user on Node B
    const unsubscribeTab1 = brokerNodeB.subscribe(testUserId, (event) => {
      receivedTab1.push(event);
    });
    const unsubscribeTab2 = brokerNodeB.subscribe(testUserId, (event) => {
      receivedTab2.push(event);
    });

    expect(brokerNodeB.getListenerCount(testUserId)).toBe(2);

    await new Promise((resolve) => setTimeout(resolve, 50));

    // Publish event from Node A
    await brokerNodeA.publish(testUserId, {
      type: 'UNREAD_COUNT_CHANGED',
      count: 3,
    });

    await new Promise((resolve) => setTimeout(resolve, 80));

    // Both tabs on Node B receive the event
    expect(receivedTab1.length).toBe(1);
    expect(receivedTab2.length).toBe(1);

    // Tab 1 closes
    unsubscribeTab1();
    expect(brokerNodeB.getListenerCount(testUserId)).toBe(1);

    // Publish second event from Node A
    await brokerNodeA.publish(testUserId, {
      type: 'UNREAD_COUNT_CHANGED',
      count: 2,
    });

    await new Promise((resolve) => setTimeout(resolve, 80));

    // Only Tab 2 receives the second event
    expect(receivedTab1.length).toBe(1);
    expect(receivedTab2.length).toBe(2);

    // Tab 2 closes
    unsubscribeTab2();
    expect(brokerNodeB.getListenerCount(testUserId)).toBe(0);
  });
});
