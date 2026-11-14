import crypto from 'node:crypto';
import {
  IWebhookVerifier,
  WebhookVerificationContext,
  WebhookVerificationResult,
} from '@/modules/communications/domain/contracts/webhook-verifier';

export class TwilioWebhookVerifier implements IWebhookVerifier {
  readonly providerType = 'twilio';

  async verify(context: WebhookVerificationContext): Promise<WebhookVerificationResult> {
    const rawSignature =
      context.headers['x-twilio-signature'] ||
      context.headers['X-Twilio-Signature'];

    if (!rawSignature || typeof rawSignature !== 'string') {
      return {
        isValid: false,
        reason: 'Missing x-twilio-signature header',
      };
    }

    if (!context.secret) {
      return {
        isValid: false,
        reason: 'Missing Twilio AuthToken for verification',
      };
    }

    try {
      // Parse params if body is URL-encoded string or record
      let params: Record<string, string> = {};
      const bodyStr = Buffer.isBuffer(context.rawBody)
        ? context.rawBody.toString('utf-8')
        : String(context.rawBody);

      if (bodyStr.includes('=')) {
        const searchParams = new URLSearchParams(bodyStr);
        searchParams.forEach((value, key) => {
          params[key] = value;
        });
      } else {
        try {
          params = JSON.parse(bodyStr);
        } catch {
          // Empty or non-key-value body
        }
      }

      // Sort keys alphabetically
      const sortedKeys = Object.keys(params).sort();
      let data = context.url;
      for (const key of sortedKeys) {
        data += key + params[key];
      }

      const expectedSignature = crypto
        .createHmac('sha1', context.secret)
        .update(data, 'utf-8')
        .digest('base64');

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

export const twilioWebhookVerifier = new TwilioWebhookVerifier();
