/**
 * Centralized Communications & Delivery Gateway Configuration
 * Adheres strictly to Principle II (No Hardcoded Values)
 */

export const COMMUNICATION_CHANNELS = ['email', 'sms', 'whatsapp', 'push'] as const;
export type CommunicationChannel = (typeof COMMUNICATION_CHANNELS)[number];

export const PROVIDER_TYPES = [
  'meta_whatsapp',
  'twilio_whatsapp',
  'twilio_sms',
  'unifonic',
  'infobip',
  'resend',
  'sendgrid',
  'smtp',
  'fcm',
] as const;
export type CommunicationProviderType = (typeof PROVIDER_TYPES)[number];

export const COMMUNICATION_QUEUES = {
  /** High priority / immediate: OTPs, Password Resets, Emergency Delay alerts */
  immediate: 'comm:immediate',
  /** Standard priority: Appointment reminders, Invoices, In-App fan-out */
  standard: 'comm:standard',
  /** Batch / Low priority: Marketing campaigns, Educational tips */
  batch: 'comm:batch',
  /** Dead Letter Queue: Exhausted failed deliveries for Sentry inspection */
  dlq: 'comm:dlq',
} as const;

export const COMMUNICATION_CONFIG = {
  retry: {
    maxAttempts: 5,
    initialDelayMs: 5000,
    backoffType: 'exponential' as const,
    maxDelayMs: 600_000, // 10 minutes
  },
  rateLimits: {
    defaultPerMinute: 60,
    metaWhatsAppDefaultPerMinute: 80,
    smsDefaultPerMinute: 30,
    emailDefaultPerMinute: 120,
  },
  retention: {
    completedJobsCount: 2000,
    failedJobsCount: 10000, // Preserves failed payloads for forensic audit
  },
  redisKeyPrefixes: {
    rateLimit: 'ratelimit:comm',
    sseUserStream: 'notifications:stream:user',
    idempotency: 'comm:idempotency',
  },
} as const;
