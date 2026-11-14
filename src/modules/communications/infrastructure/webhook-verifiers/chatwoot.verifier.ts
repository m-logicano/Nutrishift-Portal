import crypto from 'node:crypto';
import type {
  IWebhookVerifier,
  WebhookVerificationContext,
  WebhookVerificationResult,
} from '@/modules/communications/domain/contracts/webhook-verifier';

function safeTimingEqual(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided);
  const expectedBuf = Buffer.from(expected);
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | null {
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (typeof val === 'string' && val.trim().length > 0) {
    return val.trim();
  }
  return null;
}

/**
 * Fail-closed webhook verifier for Chatwoot events.
 * Supports HMAC-SHA256 signature (`x-chatwoot-signature`) or constant-time
 * shared webhook secret headers (`x-chatwoot-webhook-secret` / Bearer token).
 */
export class ChatwootWebhookVerifier implements IWebhookVerifier {
  readonly providerType = 'chatwoot' as const;

  async verify(context: WebhookVerificationContext): Promise<WebhookVerificationResult> {
    if (!context.secret) {
      return {
        isValid: false,
        reason: 'Missing configured secret for Chatwoot verification',
      };
    }

    const signatureHeader = getHeader(context.headers, 'x-chatwoot-signature');
    if (signatureHeader) {
      const normalized = signatureHeader.replace(/^sha256=/i, '');
      const rawBuf = Buffer.isBuffer(context.rawBody)
        ? context.rawBody
        : Buffer.from(context.rawBody, 'utf-8');
      const expectedHmac = crypto
        .createHmac('sha256', context.secret)
        .update(rawBuf)
        .digest('hex');

      const matched = safeTimingEqual(normalized, expectedHmac);
      return {
        isValid: matched,
        reason: matched ? undefined : 'Chatwoot HMAC signature mismatch',
      };
    }

    const secretHeader = getHeader(context.headers, 'x-chatwoot-webhook-secret');
    if (secretHeader) {
      const matched = safeTimingEqual(secretHeader, context.secret);
      return {
        isValid: matched,
        reason: matched ? undefined : 'Chatwoot webhook secret mismatch',
      };
    }

    const authHeader = getHeader(context.headers, 'authorization');
    if (authHeader?.toLowerCase().startsWith('bearer ')) {
      const token = authHeader.slice(7).trim();
      const matched = safeTimingEqual(token, context.secret);
      return {
        isValid: matched,
        reason: matched ? undefined : 'Chatwoot bearer token mismatch',
      };
    }

    return {
      isValid: false,
      reason: 'Missing x-chatwoot-signature or x-chatwoot-webhook-secret header',
    };
  }
}

export const chatwootWebhookVerifier = new ChatwootWebhookVerifier();
