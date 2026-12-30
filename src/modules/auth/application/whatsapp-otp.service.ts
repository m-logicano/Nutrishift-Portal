import 'server-only';
import crypto from 'node:crypto';
import { AUTH_CONFIG, type OtpPurpose } from '@/config/auth';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';
import { isRedisAvailable, redis } from '@/lib/redis/client';
import { checkRateLimit } from '@/lib/redis/rate-limit';
import { normalizePhoneDual } from '@/modules/patients/domain/phone-normalizer';
import { communicationService } from '@/modules/communications/application/communication.service';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import type { IMessageTemplatePort } from '@/modules/communications/domain/contracts/message-template.port';
import type { MetaHsmDispatchPayload } from '@/modules/communications/domain/templates/message-template.types';

interface StoredOtpChallenge {
  readonly hash: string;
  readonly attempts: number;
  readonly createdAtMs: number;
  readonly actorBinding?: string | null;
}

export type SendOtpResult =
  | {
      readonly ok: true;
      readonly expiresInSeconds: number;
      readonly cooldownSeconds: number;
      readonly messageId: string;
    }
  | {
      readonly ok: false;
      readonly statusCode: 400 | 429 | 502 | 503;
      readonly code:
        | 'INVALID_PHONE'
        | 'COOLDOWN_ACTIVE'
        | 'RATE_LIMIT_EXCEEDED'
        | 'OTP_STORAGE_UNAVAILABLE'
        | 'DISPATCH_FAILED';
      readonly error: string;
      readonly retryAfterSeconds?: number;
    };

export type VerifyOtpResult =
  | { readonly ok: true; readonly normalizedPhone: string }
  | {
      readonly ok: false;
      readonly statusCode: 400 | 429 | 503;
      readonly code:
        | 'INVALID_CODE_FORMAT'
        | 'INVALID_OR_EXPIRED'
        | 'TOO_MANY_ATTEMPTS'
        | 'OTP_STORAGE_UNAVAILABLE';
      readonly error: string;
    };

export interface WhatsAppOtpDeps {
  readonly isStorageAvailable: () => boolean;
  readonly getKey: (key: string) => Promise<string | null>;
  readonly setKeyEx: (key: string, ttlSeconds: number, value: string) => Promise<unknown>;
  readonly delKey: (key: string) => Promise<unknown>;
  readonly ttlKey: (key: string) => Promise<number>;
  readonly rateLimit: (
    key: string,
    maxLimit: number,
    windowSeconds: number
  ) => Promise<{ allowed: boolean; resetInSeconds: number }>;
  readonly sendWhatsApp: (params: {
    readonly tenantId: string;
    readonly destination: string;
    readonly body: string;
    readonly auditBody?: string;
    readonly sourceTemplateId?: string | null;
    readonly sourceTemplateKey?: string | null;
    readonly sourceTemplateVersion?: number | null;
    readonly metaHsm?: MetaHsmDispatchPayload | null;
    readonly purpose: OtpPurpose;
  }) => Promise<{ messageId: string }>;
  readonly templateService?: Pick<IMessageTemplatePort, 'renderByKey'>;
  readonly getTenantId: () => string;
  readonly getSecret: () => string;
  readonly generateCode: () => string;
}

function createDefaultDeps(): WhatsAppOtpDeps {
  return {
    isStorageAvailable: isRedisAvailable,
    getKey: (key) => redis.get(key),
    setKeyEx: (key, ttl, val) => redis.set(key, val, 'EX', ttl),
    delKey: (key) => redis.del(key),
    ttlKey: (key) => redis.ttl(key),
    rateLimit: (key, max, win) => checkRateLimit(key, max, win),
    sendWhatsApp: async ({
      tenantId,
      destination,
      body,
      auditBody,
      sourceTemplateId,
      sourceTemplateKey,
      sourceTemplateVersion,
      metaHsm,
      purpose,
    }) => {
      const res = await communicationService.sendMessage({
        tenantId,
        sourceModule: 'auth',
        direction: 'outbound',
        recipientId: destination,
        channel: AUTH_CONFIG.otp.channel,
        destination,
        body,
        auditBody: auditBody ?? null,
        sourceTemplateId: sourceTemplateId ?? null,
        sourceTemplateKey: sourceTemplateKey ?? null,
        sourceTemplateVersion: sourceTemplateVersion ?? null,
        metaHsm: metaHsm ?? null,
        priority: 1,
        dispatchMode: 'sync',
        metadata: { otpPurpose: purpose },
      });
      return { messageId: res.messageId };
    },
    templateService: messageTemplateService,
    getTenantId: getRequiredDefaultTenantId,
    getSecret: () => {
      const secret = (process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || '').trim();
      if (!secret) {
        throw new Error('[WhatsAppOtpService] AUTH_SECRET or NEXTAUTH_SECRET is required');
      }
      return secret;
    },
    generateCode: () => String(crypto.randomInt(100_000, 1_000_000)),
  };
}

function computeOtpHash(
  secret: string,
  purpose: OtpPurpose,
  normalizedPhone: string,
  code: string
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${purpose}:${normalizedPhone}:${code}`)
    .digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function buildChallengeKey(purpose: OtpPurpose, digitsOnly: string): string {
  return `${AUTH_CONFIG.otp.redisKeyPrefix}:${purpose}:${digitsOnly}`;
}

function buildCooldownKey(purpose: OtpPurpose, digitsOnly: string): string {
  return `${AUTH_CONFIG.otp.cooldownKeyPrefix}:${purpose}:${digitsOnly}`;
}

/**
 * Generates an HMAC-protected 6-digit OTP challenge in Redis and dispatches it
 * synchronously via the configured WhatsApp provider. Fails closed when Redis
 * or WhatsApp delivery is unavailable.
 */
export async function sendWhatsAppOtpChallenge(
  input: {
    readonly phone: string;
    readonly purpose: OtpPurpose;
    readonly locale: AuthCopyLocale;
    readonly actorBinding?: string | null;
  },
  deps: WhatsAppOtpDeps = createDefaultDeps()
): Promise<SendOtpResult> {
  const copy = getAuthCopy(input.locale);
  const dual = normalizePhoneDual(input.phone);
  if (!dual.e164 || dual.digitsOnly.length < 8) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_PHONE',
      error: copy.errors.invalidPhone,
    };
  }

  if (!deps.isStorageAvailable()) {
    return {
      ok: false,
      statusCode: 503,
      code: 'OTP_STORAGE_UNAVAILABLE',
      error: copy.otp.errors.serviceUnavailable,
    };
  }

  const cooldownKey = buildCooldownKey(input.purpose, dual.digitsOnly);
  const existingCooldown = await deps.ttlKey(cooldownKey);
  if (existingCooldown > 0) {
    return {
      ok: false,
      statusCode: 429,
      code: 'COOLDOWN_ACTIVE',
      error: copy.otp.errors.cooldownActive(existingCooldown),
      retryAfterSeconds: existingCooldown,
    };
  }

  const rate = await deps.rateLimit(
    `auth:otp:${dual.digitsOnly}`,
    AUTH_CONFIG.otp.maxSendsPerHourPerPhone,
    AUTH_CONFIG.otp.hourlyWindowSeconds
  );
  if (!rate.allowed) {
    return {
      ok: false,
      statusCode: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      error: copy.otp.errors.rateLimitExceeded,
      retryAfterSeconds: rate.resetInSeconds,
    };
  }

  const code = deps.generateCode();
  const secret = deps.getSecret();
  const hash = computeOtpHash(secret, input.purpose, dual.e164, code);
  const challengeKey = buildChallengeKey(input.purpose, dual.digitsOnly);
  const stored: StoredOtpChallenge = {
    hash,
    attempts: 0,
    createdAtMs: Date.now(),
    actorBinding: input.actorBinding?.trim().toLowerCase() || null,
  };

  await deps.setKeyEx(challengeKey, AUTH_CONFIG.otp.ttlSeconds, JSON.stringify(stored));

  try {
    const ttlMinutes = Math.max(1, Math.round(AUTH_CONFIG.otp.ttlSeconds / 60));
    const tenantId = deps.getTenantId();
    const rendered = await (deps.templateService ?? messageTemplateService).renderByKey({
      tenantId,
      templateKey: 'auth.whatsapp_otp',
      channel: AUTH_CONFIG.otp.channel,
      locale: input.locale,
      variables: {
        code,
        ttlMinutes: String(ttlMinutes),
      },
    });
    const dispatchRes = await deps.sendWhatsApp({
      tenantId,
      destination: dual.e164,
      body: rendered.body,
      auditBody: rendered.auditBody,
      sourceTemplateId: rendered.sourceTemplateId,
      sourceTemplateKey: rendered.sourceTemplateKey,
      sourceTemplateVersion: rendered.sourceTemplateVersion,
      metaHsm: rendered.metaHsm ?? null,
      purpose: input.purpose,
    });

    await deps.setKeyEx(cooldownKey, AUTH_CONFIG.otp.resendCooldownSeconds, '1');

    return {
      ok: true,
      expiresInSeconds: AUTH_CONFIG.otp.ttlSeconds,
      cooldownSeconds: AUTH_CONFIG.otp.resendCooldownSeconds,
      messageId: dispatchRes.messageId,
    };
  } catch (err) {
    // Roll back stored challenge on delivery failure so user isn't locked out
    await deps.delKey(challengeKey).catch(() => {});
    console.error('[WhatsAppOtpService] Failed to dispatch OTP via WhatsApp:', {
      purpose: input.purpose,
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      statusCode: 502,
      code: 'DISPATCH_FAILED',
      error: copy.otp.errors.dispatchFailed,
    };
  }
}

/**
 * Verifies and consumes a single-use WhatsApp OTP challenge using constant-time HMAC comparison.
 * Enforces max attempts and optional actor binding (e.g., logged-in email for medical file claim).
 */
export async function verifyAndConsumeWhatsAppOtp(
  input: {
    readonly phone: string;
    readonly code: string;
    readonly purpose: OtpPurpose;
    readonly locale: AuthCopyLocale;
    readonly expectedActorBinding?: string | null;
  },
  deps: WhatsAppOtpDeps = createDefaultDeps()
): Promise<VerifyOtpResult> {
  const copy = getAuthCopy(input.locale);
  const cleanCode = input.code.trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_CODE_FORMAT',
      error: copy.otp.errors.invalidCodeFormat,
    };
  }

  const dual = normalizePhoneDual(input.phone);
  if (!dual.e164 || dual.digitsOnly.length < 8) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_OR_EXPIRED',
      error: copy.otp.errors.invalidOrExpiredCode,
    };
  }

  if (!deps.isStorageAvailable()) {
    return {
      ok: false,
      statusCode: 503,
      code: 'OTP_STORAGE_UNAVAILABLE',
      error: copy.otp.errors.serviceUnavailable,
    };
  }

  const challengeKey = buildChallengeKey(input.purpose, dual.digitsOnly);
  const raw = await deps.getKey(challengeKey);
  if (!raw) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_OR_EXPIRED',
      error: copy.otp.errors.invalidOrExpiredCode,
    };
  }

  let parsed: StoredOtpChallenge;
  try {
    parsed = JSON.parse(raw) as StoredOtpChallenge;
  } catch {
    await deps.delKey(challengeKey);
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_OR_EXPIRED',
      error: copy.otp.errors.invalidOrExpiredCode,
    };
  }

  if (parsed.attempts >= AUTH_CONFIG.otp.maxVerifyAttempts) {
    await deps.delKey(challengeKey);
    return {
      ok: false,
      statusCode: 429,
      code: 'TOO_MANY_ATTEMPTS',
      error: copy.otp.errors.tooManyAttempts,
    };
  }

  const expectedActor = input.expectedActorBinding?.trim().toLowerCase() || null;
  if (parsed.actorBinding && parsed.actorBinding !== expectedActor) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_OR_EXPIRED',
      error: copy.otp.errors.invalidOrExpiredCode,
    };
  }

  const candidateHash = computeOtpHash(deps.getSecret(), input.purpose, dual.e164, cleanCode);
  if (!constantTimeHexEqual(parsed.hash, candidateHash)) {
    const nextAttempts = parsed.attempts + 1;
    if (nextAttempts >= AUTH_CONFIG.otp.maxVerifyAttempts) {
      await deps.delKey(challengeKey);
      return {
        ok: false,
        statusCode: 429,
        code: 'TOO_MANY_ATTEMPTS',
        error: copy.otp.errors.tooManyAttempts,
      };
    }
    const remainingTtl = Math.max(10, await deps.ttlKey(challengeKey));
    await deps.setKeyEx(
      challengeKey,
      remainingTtl,
      JSON.stringify({ ...parsed, attempts: nextAttempts })
    );
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_OR_EXPIRED',
      error: copy.otp.errors.invalidOrExpiredCode,
    };
  }

  // Single-use: consume challenge immediately on success
  await deps.delKey(challengeKey);
  return { ok: true, normalizedPhone: dual.e164 };
}
