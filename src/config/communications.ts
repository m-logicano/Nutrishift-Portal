import { z } from 'zod';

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
  'generic_http_sms',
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
    templateCatalog: 'comm:templates',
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
      default: 16 * 1024 * 1024,
    },
  },
} as const;

// ============================================================================
// Rule-Governed Non-Silent Fallback Matrix Policies (Phase 14 / Priority 5)
// ============================================================================

export const EscalationPolicySchema = z.object({
  id: z.string(),
  name: z.string(),
  primaryChannel: z.enum(COMMUNICATION_CHANNELS),
  fallbackChannel: z.enum(COMMUNICATION_CHANNELS),
  allowedSourceModules: z.array(z.string()),
  maxPriority: z.number().int().min(1).max(10).default(5), // only escalate if priority <= maxPriority
  alertOnEscalation: z.boolean().default(true),
  enabled: z.boolean().default(true),
});
export type EscalationPolicy = z.infer<typeof EscalationPolicySchema>;

export const ESCALATION_POLICIES: Record<string, EscalationPolicy> = {
  whatsapp_to_sms: {
    id: 'whatsapp_to_sms',
    name: 'WhatsApp ➔ SMS Critical Escalation',
    primaryChannel: 'whatsapp',
    fallbackChannel: 'sms',
    allowedSourceModules: ['auth', 'appointments', 'billing', 'notifications', 'chat'],
    maxPriority: 5,
    alertOnEscalation: true,
    enabled: true,
  },
  email_to_sms: {
    id: 'email_to_sms',
    name: 'Email ➔ SMS High-Priority Escalation',
    primaryChannel: 'email',
    fallbackChannel: 'sms',
    allowedSourceModules: ['auth', 'billing'],
    maxPriority: 1, // Only emergency OTPs & urgent billing notices
    alertOnEscalation: true,
    enabled: true,
  },
};

/**
 * Resolves whether an escalation fallback policy governs the failed dispatch attempt.
 * Returns null if no active policy applies or priority does not qualify for escalation.
 */
export function resolveEscalationPolicy(
  channel: CommunicationChannel,
  sourceModule: string,
  priority: number = 5
): EscalationPolicy | null {
  for (const policy of Object.values(ESCALATION_POLICIES)) {
    if (!policy.enabled) continue;
    if (policy.primaryChannel !== channel) continue;
    if (priority > policy.maxPriority) continue;

    const matchesModule =
      policy.allowedSourceModules.includes('*') ||
      policy.allowedSourceModules.includes(sourceModule);

    if (matchesModule) {
      return policy;
    }
  }

  return null;
}
