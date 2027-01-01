import { z } from 'zod';

/**
 * Centralized Communications & Delivery Gateway Configuration
 * Adheres strictly to Principle II (No Hardcoded Values)
 */

export const COMMUNICATION_CHANNELS = ['email', 'sms', 'whatsapp', 'push', 'telegram'] as const;
export type CommunicationChannel = (typeof COMMUNICATION_CHANNELS)[number];

export const PROVIDER_TYPES = [
  'meta_whatsapp',
  'twilio_whatsapp',
  'evolution_api',
  'chatwoot',
  'telegram_bot',
  'twilio_sms',
  'generic_http_sms',
  'resend',
  'smtp',
] as const;
export type CommunicationProviderType = (typeof PROVIDER_TYPES)[number];

export const COMMUNICATION_QUEUES = {
  /** High priority / immediate: OTPs, Password Resets, Emergency Delay alerts */
  immediate: 'comm-immediate',
  /** Standard priority: Appointment reminders, Invoices, In-App fan-out */
  standard: 'comm-standard',
  /** Batch / Low priority: Marketing campaigns, Educational tips */
  batch: 'comm-batch',
  /** Dead Letter Queue: Exhausted failed deliveries for Sentry inspection */
  dlq: 'comm-dlq',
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
    telegramDefaultPerMinute: 30,
  },
  retention: {
    completedJobsCount: 2000,
    failedJobsCount: 10000, // Preserves failed payloads for forensic audit
  },
  redisKeyPrefixes: {
    rateLimit: 'ratelimit:comm',
    sseUserStream: 'notifications:stream:user',
    idempotency: 'comm:idempotency',
    templateCatalog: 'comm:templates',
  },
  api: {
    chatConversations: '/api/admin/communications/chat',
    chatThread: (patientId: string): string =>
      `/api/admin/communications/chat/${encodeURIComponent(patientId)}`,
  },
  polling: {
    /** Bound SQL scan when building doctor-patient chat conversation summaries */
    recentMessagesLimit: 500,
  },
  attachments: {
    allowedMimeTypes: [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
    ] as const,
    maxSizeBytes: {
      whatsapp: 16 * 1024 * 1024, // 16 MB Meta WhatsApp Cloud API document limit
      email: 25 * 1024 * 1024,    // 25 MB standard email provider limit
      telegram: 50 * 1024 * 1024, // 50 MB Telegram Bot document limit
      default: 16 * 1024 * 1024,
    },
  },
} as const;

export const WHATSAPP_CONFIG = {
  waBaseUrl: 'https://wa.me',
  defaultCountryCode: '20', // Egypt
  defaultClinicWhatsapp: '201000000000',
} as const;

export const EVOLUTION_API_CONFIG = {
  dispatchTimeoutMs: 15_000,
  healthCheckTimeoutMs: 5_000,
} as const;

// ============================================================================
// Communication Environment Schemas & Resolvers
// ============================================================================

/**
 * Resolves the configured default portal tenant ID when an explicit tenant context
 * is strictly expected from runtime configuration. Fails loud if unset.
 */
export function getRequiredDefaultTenantId(): string {
  const tenantId = process.env.DEFAULT_TENANT_ID?.trim();
  if (!tenantId) {
    throw new Error('[Communications Config] DEFAULT_TENANT_ID environment variable is required');
  }
  return tenantId;
}

/**
 * Resolves a required configuration string from environment variables or throws loudly.
 */
export function getRequiredEnvValue(envName: string, scope: string = 'Communications Config'): string {
  const value = process.env[envName]?.trim();
  if (!value) {
    throw new Error(`[${scope}] ${envName} environment variable is required`);
  }
  return value;
}

export const DEFAULT_NOTIFICATION_SUBJECT = 'Nutrishift Portal Notification';

export const EvolutionEnvSchema = z.object({
  baseUrl: z.string().url('Invalid EVOLUTION_API_BASE_URL'),
  apiKey: z.string().min(1, 'EVOLUTION_API_KEY is required'),
  instanceName: z.string().min(1, 'EVOLUTION_INSTANCE_NAME is required'),
  senderPhone: z.string().min(8, 'EVOLUTION_SENDER_PHONE must be a valid phone string'),
});

export const ChatwootEnvSchema = z.object({
  baseUrl: z.string().url('Invalid CHATWOOT_BASE_URL'),
  apiToken: z.string().min(1, 'CHATWOOT_API_TOKEN is required'),
  accountId: z.coerce.number().int().positive('CHATWOOT_ACCOUNT_ID must be a positive integer'),
  inboxId: z.coerce.number().int().positive().optional(),
});

export const TelegramEnvSchema = z.object({
  botToken: z.string().min(1, 'TELEGRAM_BOT_TOKEN is required'),
});

