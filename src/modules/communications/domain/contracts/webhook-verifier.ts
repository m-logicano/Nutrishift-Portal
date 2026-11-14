import { z } from 'zod';

export type WebhookProvider =
  | 'meta_whatsapp'
  | 'twilio_sms'
  | 'twilio_whatsapp'
  | 'telegram_bot'
  | 'evolution_api'
  | 'chatwoot';

export interface WebhookVerificationContext {
  rawBody: string | Buffer;
  headers: Record<string, string | string[] | undefined>;
  url: string;
  secret: string;
}

export interface WebhookVerificationResult {
  isValid: boolean;
  reason?: string;
}

export interface IWebhookVerifier {
  readonly providerType: WebhookProvider | 'twilio';
  verify(context: WebhookVerificationContext): Promise<WebhookVerificationResult>;
}

export const WebhookPayloadHeaderSchema = z.object({
  signature: z.string().min(1),
  timestamp: z.string().optional(),
});
