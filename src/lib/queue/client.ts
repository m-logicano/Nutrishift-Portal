import { Queue, type ConnectionOptions } from 'bullmq';
import { COMMUNICATION_QUEUES, COMMUNICATION_CONFIG } from '@/config/communications';
import { EXTERNAL_SYNC_CONFIG } from '@/config/integrations';

function getQueueConnection(): ConnectionOptions {
  if (process.env.REDIS_URL) {
    try {
      const parsed = new URL(process.env.REDIS_URL);
      return {
        host: parsed.hostname,
        port: parseInt(parsed.port || '6379', 10),
        username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
        password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
        ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
        maxRetriesPerRequest: null, // Required by BullMQ
        enableReadyCheck: false,
        lazyConnect: true,
      };
    } catch {
      // Fallback to individual vars below
    }
  }

  return {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
  };
}

export const queueConnection: ConnectionOptions = getQueueConnection();

// Singleton queues container
const globalForQueues = globalThis as unknown as {
  notificationQueue?: Queue;
  paymentProcessingQueue?: Queue;
  appointmentQueue?: Queue;
  commImmediateQueue?: Queue;
  commStandardQueue?: Queue;
  commBatchQueue?: Queue;
  commDlq?: Queue;
  workflowQueue?: Queue;
  externalSyncQueue?: Queue;
};

export function getAppointmentQueue(): Queue {
  if (!globalForQueues.appointmentQueue) {
    globalForQueues.appointmentQueue = new Queue('appointment-queue', {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: true,
        removeOnFail: { count: 1000 },
      },
    });
  }
  return globalForQueues.appointmentQueue;
}

export function getNotificationQueue(): Queue {
  if (!globalForQueues.notificationQueue) {
    globalForQueues.notificationQueue = new Queue('notifications', {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 60000, // 1m, 2m, 4m
        },
        removeOnComplete: { count: 1000 },
        removeOnFail: { count: 5000 }, // Preserves failed jobs for Dead Letter Queue inspection
      },
    });
  }
  return globalForQueues.notificationQueue;
}

export function getPaymentProcessingQueue(): Queue {
  if (!globalForQueues.paymentProcessingQueue) {
    globalForQueues.paymentProcessingQueue = new Queue('payment-processing', {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: 5,
        backoff: {
          type: 'exponential',
          delay: 30000,
        },
        removeOnComplete: { count: 1000 },
        removeOnFail: { count: 5000 },
      },
    });
  }
  return globalForQueues.paymentProcessingQueue;
}

export function getCommImmediateQueue(): Queue {
  if (!globalForQueues.commImmediateQueue) {
    globalForQueues.commImmediateQueue = new Queue(COMMUNICATION_QUEUES.immediate, {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: COMMUNICATION_CONFIG.retry.maxAttempts,
        backoff: {
          type: COMMUNICATION_CONFIG.retry.backoffType,
          delay: 3000,
        },
        removeOnComplete: { count: COMMUNICATION_CONFIG.retention.completedJobsCount },
        removeOnFail: { count: COMMUNICATION_CONFIG.retention.failedJobsCount },
      },
    });
  }
  return globalForQueues.commImmediateQueue;
}

export function getCommStandardQueue(): Queue {
  if (!globalForQueues.commStandardQueue) {
    globalForQueues.commStandardQueue = new Queue(COMMUNICATION_QUEUES.standard, {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: COMMUNICATION_CONFIG.retry.maxAttempts,
        backoff: {
          type: COMMUNICATION_CONFIG.retry.backoffType,
          delay: COMMUNICATION_CONFIG.retry.initialDelayMs,
        },
        removeOnComplete: { count: COMMUNICATION_CONFIG.retention.completedJobsCount },
        removeOnFail: { count: COMMUNICATION_CONFIG.retention.failedJobsCount },
      },
    });
  }
  return globalForQueues.commStandardQueue;
}

export function getCommBatchQueue(): Queue {
  if (!globalForQueues.commBatchQueue) {
    globalForQueues.commBatchQueue = new Queue(COMMUNICATION_QUEUES.batch, {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 10000,
        },
        removeOnComplete: { count: COMMUNICATION_CONFIG.retention.completedJobsCount },
        removeOnFail: { count: COMMUNICATION_CONFIG.retention.failedJobsCount },
      },
    });
  }
  return globalForQueues.commBatchQueue;
}

export function getCommDlq(): Queue {
  if (!globalForQueues.commDlq) {
    globalForQueues.commDlq = new Queue(COMMUNICATION_QUEUES.dlq, {
      connection: queueConnection,
      defaultJobOptions: {
        removeOnComplete: false,
        removeOnFail: false,
      },
    });
  }
  return globalForQueues.commDlq;
}

/**
 * Lazy proxy exports so BullMQ does not attempt TCP connect during Next.js static builds
 */
export const notificationQueue = new Proxy({} as Queue, {
  get(_target, prop) {
    const q = getNotificationQueue();
    const val = (q as unknown as Record<string, unknown>)[prop as string];
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(q) : val;
  },
});

export const paymentProcessingQueue = new Proxy({} as Queue, {
  get(_target, prop) {
    const q = getPaymentProcessingQueue();
    const val = (q as unknown as Record<string, unknown>)[prop as string];
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(q) : val;
  },
});

export const appointmentQueue = new Proxy({} as Queue, {
  get(_target, prop) {
    const q = getAppointmentQueue();
    const val = (q as unknown as Record<string, unknown>)[prop as string];
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(q) : val;
  },
});

export const commImmediateQueue = new Proxy({} as Queue, {
  get(_target, prop) {
    const q = getCommImmediateQueue();
    const val = (q as unknown as Record<string, unknown>)[prop as string];
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(q) : val;
  },
});

export const commStandardQueue = new Proxy({} as Queue, {
  get(_target, prop) {
    const q = getCommStandardQueue();
    const val = (q as unknown as Record<string, unknown>)[prop as string];
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(q) : val;
  },
});

export const commBatchQueue = new Proxy({} as Queue, {
  get(_target, prop) {
    const q = getCommBatchQueue();
    const val = (q as unknown as Record<string, unknown>)[prop as string];
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(q) : val;
  },
});

export const commDlq = new Proxy({} as Queue, {
  get(_target, prop) {
    const q = getCommDlq();
    const val = (q as unknown as Record<string, unknown>)[prop as string];
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(q) : val;
  },
});

export function getWorkflowQueue(): Queue {
  if (!globalForQueues.workflowQueue) {
    globalForQueues.workflowQueue = new Queue('workflow-step-queue', {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: true,
        removeOnFail: { count: 5000 },
      },
    });
  }
  return globalForQueues.workflowQueue;
}

export const workflowQueue = new Proxy({} as Queue, {
  get(_target, prop) {
    const q = getWorkflowQueue();
    const val = (q as unknown as Record<string, unknown>)[prop as string];
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(q) : val;
  },
});

export function getExternalSyncQueue(): Queue {
  if (!globalForQueues.externalSyncQueue) {
    globalForQueues.externalSyncQueue = new Queue(EXTERNAL_SYNC_CONFIG.queue.name, {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: EXTERNAL_SYNC_CONFIG.queue.maxAttempts,
        backoff: {
          type: EXTERNAL_SYNC_CONFIG.queue.backoffType,
          delay: EXTERNAL_SYNC_CONFIG.queue.initialDelayMs,
        },
        removeOnComplete: { count: EXTERNAL_SYNC_CONFIG.queue.completedJobsCount },
        removeOnFail: { count: EXTERNAL_SYNC_CONFIG.queue.failedJobsCount },
      },
    });
  }
  return globalForQueues.externalSyncQueue;
}

export const externalSyncQueue = new Proxy({} as Queue, {
  get(_target, prop) {
    const q = getExternalSyncQueue();
    const val = (q as unknown as Record<string, unknown>)[prop as string];
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(q) : val;
  },
});
