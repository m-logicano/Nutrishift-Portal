/**
 * Contract: Fail-Closed Cryptographic Webhook Verification
 * Verifies inbound provider signatures/secrets using vault credentials or explicit server secret.
 * Missing headers return 401/403; unconfigured verifier secrets return 503 (never fail-open).
 */

export type WebhookProvider =
  | 'meta_whatsapp'
  | 'twilio_sms'
  | 'twilio_whatsapp'
  | 'telegram_bot'
  | 'evolution_api'
  | 'chatwoot';

export interface WebhookVerificationContext {
  headers: Headers;
  rawBody: string;
  url: string;
  secret: string;
}

export interface WebhookVerificationResult {
  verified: boolean;
  statusCode: 200 | 401 | 403 | 503;
  reason?: string;
}

export interface IWebhookSignatureVerifier {
  verify(
    provider: WebhookProvider,
    ctx: WebhookVerificationContext
  ): Promise<WebhookVerificationResult>;
}
