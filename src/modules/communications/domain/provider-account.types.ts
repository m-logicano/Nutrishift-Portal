import { z } from 'zod';
import type { CommunicationChannel, CommunicationProviderType } from '@/config/communications';

/**
 * 1. Meta WhatsApp Cloud API Config Schema
 */
export const MetaWhatsAppConfigSchema = z.object({
  phoneNumberId: z.string().min(1, 'Phone Number ID is required'),
  wabaId: z.string().min(1, 'WhatsApp Business Account ID is required'),
  accessToken: z.string().min(1, 'Graph API Access Token is required'),
  appSecret: z.string().min(1).optional(),
  verifyToken: z.string().min(1).optional(),
  apiVersion: z.string().default('v20.0'),
});
export type MetaWhatsAppConfig = z.infer<typeof MetaWhatsAppConfigSchema>;

/**
 * 2. Twilio (WhatsApp & SMS) Config Schema
 */
export const TwilioConfigSchema = z.object({
  accountSid: z.string().startsWith('AC', 'Invalid Twilio Account SID (must start with AC)'),
  authToken: z.string().min(16, 'Twilio Auth Token is required'),
  fromNumber: z.string().min(8, 'Sender Phone Number is required'),
});
export type TwilioConfig = z.infer<typeof TwilioConfigSchema>;

/**
 * 3. Resend Email Config Schema
 */
export const ResendConfigSchema = z.object({
  apiKey: z.string().startsWith('re_', 'Invalid Resend API Key (must start with re_)'),
  fromEmail: z.string().email('Valid fromEmail is required'),
  fromName: z.string().min(1, 'fromName is required'),
  replyTo: z.string().email().optional(),
});
export type ResendConfig = z.infer<typeof ResendConfigSchema>;

/**
 * 4. Custom SMTP Config Schema (BYOK for clinics with private email servers)
 */
export const SmtpConfigSchema = z.object({
  host: z.string().min(1, 'SMTP host is required'),
  port: z.coerce.number().int().min(1).max(65535),
  secure: z.boolean().default(true),
  auth: z.object({
    user: z.string().min(1, 'SMTP username is required'),
    pass: z.string().min(1, 'SMTP password is required'),
  }),
  fromEmail: z.string().email('Valid fromEmail is required'),
  fromName: z.string().min(1, 'fromName is required'),
});
export type SmtpConfig = z.infer<typeof SmtpConfigSchema>;

/**
 * 7. Evolution API (Self-Hosted WhatsApp) Config Schema
 */
export const EvolutionApiConfigSchema = z.object({
  baseUrl: z.string().url('Evolution API Base URL must be a valid URL'),
  apiKey: z.string().min(1, 'Evolution API Global or Instance Key is required'),
  instanceName: z.string().min(1, 'Instance name is required'),
  webhookUrl: z.string().url().optional().nullable(),
  webhookSecret: z.string().min(1).optional(),
});
export type EvolutionApiConfig = z.infer<typeof EvolutionApiConfigSchema>;

/**
 * 8. Chatwoot Omnichannel Config Schema
 */
export const ChatwootConfigSchema = z.object({
  baseUrl: z.string().url('Chatwoot Base URL must be a valid URL'),
  apiAccessToken: z.string().min(1, 'Chatwoot User or Bot API Access Token is required'),
  accountId: z.coerce.number().int().positive('Chatwoot Account ID must be a positive integer'),
  inboxId: z.coerce.number().int().positive().optional().nullable(),
  webhookSecret: z.string().min(1).optional(),
});
export type ChatwootConfig = z.infer<typeof ChatwootConfigSchema>;

/**
 * 9. Telegram Bot API Config Schema
 */
export const TelegramBotConfigSchema = z.object({
  botToken: z.string().min(1, 'Telegram Bot Token from @BotFather is required'),
  parseMode: z.enum(['HTML', 'MarkdownV2', 'Markdown']).default('HTML'),
  secretToken: z.string().min(1).optional(),
});
export type TelegramBotConfig = z.infer<typeof TelegramBotConfigSchema>;

/**
 * 10. Generic HTTP / REST SMS Config Schema
 */
export const GenericHttpConfigSchema = z.object({
  endpointUrl: z.string().url('A valid URL endpoint is required'),
  httpMethod: z.enum(['POST_JSON', 'POST_FORM', 'GET']).default('POST_JSON'),
  headersJson: z.string().optional().nullable(),
  bodyTemplate: z.string().min(1, 'Body template or query pattern is required'),
  successPattern: z.string().optional().nullable(),
  messageIdPath: z.string().optional().nullable(),
});
export type GenericHttpConfig = z.infer<typeof GenericHttpConfigSchema>;

export interface ProviderAccountDTO {
  id: string;
  tenantId?: string | null;
  branchId?: string | null;
  userId?: string | null;
  channel: CommunicationChannel;
  providerType: CommunicationProviderType;
  accountName: string;
  senderIdentity: string;
  isDefault: boolean;
  isEnabled: boolean;
  priority: number;
  rateLimitPerMinute?: number | null;
  healthStatus: 'healthy' | 'degraded' | 'failing' | 'unconfigured';
  lastHealthCheckAt?: string | null;
  createdAt: string;
}

/**
 * Type-safe configuration validator resolver
 */
export function validateProviderConfig(
  providerType: CommunicationProviderType,
  config: unknown
): unknown {
  switch (providerType) {
    case 'meta_whatsapp':
      return MetaWhatsAppConfigSchema.parse(config);
    case 'twilio_whatsapp':
    case 'twilio_sms':
      return TwilioConfigSchema.parse(config);
    case 'resend':
      return ResendConfigSchema.parse(config);
    case 'smtp':
      return SmtpConfigSchema.parse(config);
    case 'generic_http_sms':
      return GenericHttpConfigSchema.parse(config);
    case 'evolution_api':
      return EvolutionApiConfigSchema.parse(config);
    case 'chatwoot':
      return ChatwootConfigSchema.parse(config);
    case 'telegram_bot':
      return TelegramBotConfigSchema.parse(config);
    default:
      throw new Error(`Unsupported provider config type: "${providerType}"`);
  }
}
