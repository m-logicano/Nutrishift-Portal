import crypto from 'node:crypto';
import {
  IWebhookVerifier,
  WebhookVerificationContext,
  WebhookVerificationResult,
} from '@/modules/communications/domain/contracts/webhook-verifier';

export class EvolutionApiWebhookVerifier implements IWebhookVerifier {
  readonly providerType = 'evolution_api';

  async verify(context: WebhookVerificationContext): Promise<WebhookVerificationResult> {
    const rawApiKey =
      context.headers['apikey'] ||
      context.headers['apiKey'] ||
      context.headers['x-api-key'];

    if (!rawApiKey || typeof rawApiKey !== 'string') {
      return {
        isValid: false,
        reason: 'Missing apikey header',
      };
    }

    if (!context.secret) {
      return {
        isValid: false,
        reason: 'Missing configured secret for Evolution API verification',
      };
    }

    try {
      const tokenBuffer = Buffer.from(rawApiKey);
      const secretBuffer = Buffer.from(context.secret);

      if (tokenBuffer.length !== secretBuffer.length) {
        return {
          isValid: false,
          reason: 'API key mismatch (length difference)',
        };
      }

      const isValid = crypto.timingSafeEqual(tokenBuffer, secretBuffer);

      return {
        isValid,
        reason: isValid ? undefined : 'API key mismatch',
      };
    } catch (err) {
      return {
        isValid: false,
        reason: `Verification error: ${(err as Error).message}`,
      };
    }
  }
}

export const evolutionApiWebhookVerifier = new EvolutionApiWebhookVerifier();
