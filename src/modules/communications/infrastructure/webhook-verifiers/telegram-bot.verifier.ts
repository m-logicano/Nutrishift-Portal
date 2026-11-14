import crypto from 'node:crypto';
import {
  IWebhookVerifier,
  WebhookVerificationContext,
  WebhookVerificationResult,
} from '@/modules/communications/domain/contracts/webhook-verifier';

export class TelegramBotWebhookVerifier implements IWebhookVerifier {
  readonly providerType = 'telegram_bot';

  async verify(context: WebhookVerificationContext): Promise<WebhookVerificationResult> {
    const rawToken =
      context.headers['x-telegram-bot-api-secret-token'] ||
      context.headers['X-Telegram-Bot-Api-Secret-Token'];

    if (!rawToken || typeof rawToken !== 'string') {
      return {
        isValid: false,
        reason: 'Missing x-telegram-bot-api-secret-token header',
      };
    }

    if (!context.secret) {
      return {
        isValid: false,
        reason: 'Missing configured secret token for verification',
      };
    }

    try {
      const tokenBuffer = Buffer.from(rawToken);
      const secretBuffer = Buffer.from(context.secret);

      if (tokenBuffer.length !== secretBuffer.length) {
        return {
          isValid: false,
          reason: 'Secret token mismatch (length difference)',
        };
      }

      const isValid = crypto.timingSafeEqual(tokenBuffer, secretBuffer);

      return {
        isValid,
        reason: isValid ? undefined : 'Secret token mismatch',
      };
    } catch (err) {
      return {
        isValid: false,
        reason: `Verification error: ${(err as Error).message}`,
      };
    }
  }
}

export const telegramBotWebhookVerifier = new TelegramBotWebhookVerifier();
