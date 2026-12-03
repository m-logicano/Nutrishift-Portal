import crypto from 'node:crypto';
import type { InAppStreamEvent } from '../domain/contracts/in-app-stream.contract';
import { COMMUNICATION_CONFIG } from '@/config/communications';
import { isRedisAvailable } from '@/lib/redis/circuit';
import { getRedisPublisher, getRedisSubscriber } from '@/lib/redis/client';
import type Redis from 'ioredis';

/**
 * Envelope for distributing SSE events across multiple Node.js / Pod instances.
 * originNodeId prevents event echo/duplication on the publishing node.
 */
interface DistributedSseMessage {
  originNodeId: string;
  event: InAppStreamEvent;
}

/**
 * Distributed Multi-Instance Redis SSE Event Broker.
 * Facilitates real-time Server-Sent Events fan-out across multiple Next.js pods.
 *
 * Architecture & Guarantees:
 * 1. Zero-Latency Local Dispatch: Publishing node dispatches immediately to its local clients.
 * 2. Cross-Pod Fan-Out: Publishes to Redis Pub/Sub; remote pods dispatch to their connected clients.
 * 3. Echo Prevention: Remote pods filter by originNodeId to prevent duplicate deliveries.
 * 4. Channel Reference Counting: Multiplexes multiple connections per user into a single Redis subscription.
 * 5. Leak-Free Teardown: Automatically issues UNSUBSCRIBE when the last client for a user disconnects.
 */
export class NotificationSseBroker {
  public readonly nodeId: string;
  private userListeners: Map<string, Set<(event: InAppStreamEvent) => void>> = new Map();
  private subscriberInitialized = false;
  private publisher: Redis | null = null;
  private subscriber: Redis | null = null;

  constructor(publisher?: Redis, subscriber?: Redis, nodeId?: string) {
    this.nodeId = nodeId || crypto.randomUUID();
    if (publisher) {
      this.publisher = publisher;
    }
    if (subscriber) {
      this.subscriber = subscriber;
      this.initSubscriber();
    }
  }

  private getPublisher(): Redis {
    if (!this.publisher) {
      this.publisher = getRedisPublisher();
    }
    return this.publisher;
  }

  private getSubscriber(): Redis {
    if (!this.subscriber) {
      this.subscriber = getRedisSubscriber();
      this.initSubscriber();
    }
    return this.subscriber;
  }

  private initSubscriber(): void {
    if (this.subscriberInitialized || !this.subscriber) {
      return;
    }
    this.subscriberInitialized = true;

    this.subscriber.on('message', (channel: string, message: string) => {
      this.handleIncomingRedisMessage(channel, message);
    });

    this.subscriber.on('error', (err: Error) => {
      console.error(`[NotificationSseBroker:${this.nodeId}] Redis Subscriber Error:`, err.message);
    });
  }

  /**
   * Processes incoming Redis Pub/Sub messages delivered to this node.
   */
  private handleIncomingRedisMessage(channel: string, rawMessage: string): void {
    const prefix = `${COMMUNICATION_CONFIG.redisKeyPrefixes.sseUserStream}:`;
    if (!channel.startsWith(prefix)) {
      return;
    }

    const userId = channel.slice(prefix.length);
    const callbacks = this.userListeners.get(userId);
    if (!callbacks || callbacks.size === 0) {
      return;
    }

    try {
      const parsed = JSON.parse(rawMessage) as DistributedSseMessage;

      // Echo Prevention: If this node originally dispatched the message locally, do not duplicate
      if (parsed.originNodeId === this.nodeId) {
        return;
      }

      for (const cb of callbacks) {
        try {
          cb(parsed.event);
        } catch (cbErr) {
          console.error(
            `[NotificationSseBroker:${this.nodeId}] Listener callback error for user "${userId}":`,
            (cbErr as Error).message
          );
        }
      }
    } catch (parseErr) {
      console.error(
        `[NotificationSseBroker:${this.nodeId}] Failed to parse Redis message on channel "${channel}":`,
        (parseErr as Error).message
      );
    }
  }

  private channelName(userId: string): string {
    return `${COMMUNICATION_CONFIG.redisKeyPrefixes.sseUserStream}:${userId}`;
  }

  /**
   * Publishes an event to a user's active SSE stream across all cluster nodes.
   */
  async publish(userId: string, event: InAppStreamEvent): Promise<void> {
    // 1. Immediate local dispatch for zero latency on the publishing node
    const localCallbacks = this.userListeners.get(userId);
    if (localCallbacks && localCallbacks.size > 0) {
      for (const cb of localCallbacks) {
        try {
          cb(event);
        } catch (localErr) {
          console.error(
            `[NotificationSseBroker:${this.nodeId}] Local listener dispatch error for user "${userId}":`,
            (localErr as Error).message
          );
        }
      }
    }

    // 2. Broadcast across distributed cluster via Redis Pub/Sub when Redis is available (or injected in tests)
    if (!this.publisher && !isRedisAvailable()) {
      return;
    }

    const channel = this.channelName(userId);
    const payload: DistributedSseMessage = {
      originNodeId: this.nodeId,
      event,
    };

    try {
      const publisher = this.getPublisher();
      await publisher.publish(channel, JSON.stringify(payload));
    } catch (err) {
      console.error(
        `[NotificationSseBroker:${this.nodeId}] Failed to publish event to Redis channel "${channel}":`,
        (err as Error).message
      );
    }
  }

  /**
   * Subscribes an SSE connection to events for a specific user.
   * Employs channel reference counting to minimize Redis subscription commands.
   * Returns an unsubscribe cleanup callback.
   */
  subscribe(userId: string, onEvent: (event: InAppStreamEvent) => void): () => void {
    let callbacks = this.userListeners.get(userId);
    const isFirstSubscriber = !callbacks || callbacks.size === 0;

    if (!callbacks) {
      callbacks = new Set();
      this.userListeners.set(userId, callbacks);
    }

    callbacks.add(onEvent);

    // If first subscriber on this node, subscribe to the Redis channel (skip if Redis is unavailable)
    if (isFirstSubscriber && (this.subscriber !== null || isRedisAvailable())) {
      const channel = this.channelName(userId);
      try {
        const subscriber = this.getSubscriber();
        subscriber.subscribe(channel).catch((err: Error) => {
          console.error(
            `[NotificationSseBroker:${this.nodeId}] Failed to subscribe to Redis channel "${channel}":`,
            err.message
          );
        });
      } catch (err) {
        console.error(
          `[NotificationSseBroker:${this.nodeId}] Subscriber client error for channel "${channel}":`,
          (err as Error).message
        );
      }
    }

    // Unsubscribe callback with channel teardown on last listener disconnect
    return () => {
      const activeCallbacks = this.userListeners.get(userId);
      if (!activeCallbacks) {
        return;
      }

      activeCallbacks.delete(onEvent);

      if (activeCallbacks.size === 0) {
        this.userListeners.delete(userId);
        if (!this.subscriber) {
          return;
        }
        const channel = this.channelName(userId);
        try {
          this.subscriber.unsubscribe(channel).catch((err: Error) => {
            console.error(
              `[NotificationSseBroker:${this.nodeId}] Failed to unsubscribe from Redis channel "${channel}":`,
              err.message
            );
          });
        } catch (err) {
          console.error(
            `[NotificationSseBroker:${this.nodeId}] Error unsubscribing from Redis channel "${channel}":`,
            (err as Error).message
          );
        }
      }
    };
  }

  /**
   * Returns current active listener count for a given user on this node.
   */
  getListenerCount(userId: string): number {
    return this.userListeners.get(userId)?.size ?? 0;
  }

  /**
   * Cleans up all active subscriptions and listeners on this broker.
   */
  async close(): Promise<void> {
    const channels = Array.from(this.userListeners.keys()).map((u) => this.channelName(u));
    this.userListeners.clear();

    if (channels.length > 0 && this.subscriber) {
      try {
        await this.subscriber.unsubscribe(...channels);
      } catch {
        // Suppress on close
      }
    }
  }
}

export const notificationSseBroker = new NotificationSseBroker();
