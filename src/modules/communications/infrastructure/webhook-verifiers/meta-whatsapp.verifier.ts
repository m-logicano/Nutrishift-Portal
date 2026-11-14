import crypto from 'node:crypto';
import {
  IWebhookVerifier,
  WebhookVerificationContext,
  WebhookVerificationResult,
} from '@/modules/communications/domain/contracts/webhook-verifier';

export class MetaWhatsAppWebhookVerifier implements IWebhookVerifier {
  readonly providerType = 'meta_whatsapp';

  async verify(context: WebhookVerificationContext): Promise<WebhookVerificationResult> {
    const rawSignature =
      context.headers['x-hub-signature-256'] ||
      context.headers['X-Hub-Signature-256'];

    if (!rawSignature || typeof rawSignature !== 'string') {
      return {
        isValid: false,
        reason: 'Missing x-hub-signature-256 header',
      };
    }

    if (!context.secret) {
      return {
        isValid: false,
        reason: 'Missing webhook secret for verification',
      };
    }

    // Check freshness if timestamp header is provided (max 5 minutes skew)
    const timestampHeader =
      context.headers['x-hub-signature-timestamp'] ||
      context.headers['X-Hub-Signature-Timestamp'];
    if (timestampHeader && typeof timestampHeader === 'string') {
      const parsedTime = parseInt(timestampHeader, 10);
      if (!Number.isNaN(parsedTime)) {
        const currentTime = Math.floor(Date.now() / 1000);
        if (Math.abs(currentTime - parsedTime) > 300) {
          return {
            isValid: false,
            reason: 'Webhook timestamp skew exceeds 300 seconds (replay attack protection)',
          };
        }
      }
    }

    try {
      const rawBodyBuffer = Buffer.isBuffer(context.rawBody)
        ? context.rawBody
        : Buffer.from(context.rawBody, 'utf-8');

      const expectedHmac = crypto
        .createHmac('sha256', context.secret)
        .update(rawBodyBuffer)
        .digest('hex');

      const expectedSignature = `sha256=${expectedHmac}`;

      const sigBuffer = Buffer.from(rawSignature);
      const expectedBuffer = Buffer.from(expectedSignature);

      if (sigBuffer.length !== expectedBuffer.length) {
        return {
          isValid: false,
          reason: 'Signature mismatch (invalid length)',
        };
      }

      const isValid = crypto.timingSafeEqual(sigBuffer, expectedBuffer);

      return {
        isValid,
        reason: isValid ? undefined : 'Signature mismatch (hash mismatch)',
      };
    } catch (err) {
      return {
        isValid: false,
        reason: `Verification error: ${(err as Error).message}`,
      };
    }
  }
}

export const metaWhatsAppWebhookVerifier = new MetaWhatsAppWebhookVerifier();
