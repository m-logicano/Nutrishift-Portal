import crypto from 'node:crypto';
import * as Sentry from '@sentry/nextjs';
import { z } from 'zod';
import type Redis from 'ioredis';
import { redis } from '@/lib/redis/client';
import type { CommunicationTelegramLinkEntity } from '@/server/db/schema';
import {
  TelegramLinkRepository,
  telegramLinkRepo,
} from '../infrastructure/telegram-link.repo';

export const TELEGRAM_ENROLLMENT_KEY_PREFIX = 'comm:tg:enroll:';
export const TELEGRAM_ENROLLMENT_TTL_SECONDS = 86400; // 24h enrollment window (EC-004)

export const TelegramEnrollmentPayloadSchema = z.object({
  tenantId: z.string().min(1),
  patientId: z.string().min(1),
  userId: z.string().min(1).optional(),
  providerAccountId: z.string().min(1).optional(),
});
export type TelegramEnrollmentPayload = z.infer<typeof TelegramEnrollmentPayloadSchema>;

export class TelegramEnrollmentUnavailableError extends Error {
  readonly code = 'TELEGRAM_ENROLLMENT_UNAVAILABLE' as const;

  constructor(message: string) {
    super(message);
    this.name = 'TelegramEnrollmentUnavailableError';
  }
}

export class TelegramEnrollmentTokenInvalidError extends Error {
  readonly code = 'INVALID_OR_EXPIRED_ENROLLMENT_TOKEN' as const;

  constructor(message: string) {
    super(message);
    this.name = 'TelegramEnrollmentTokenInvalidError';
  }
}

export class TelegramEnrollmentService {
  private readonly redisClient: Redis | null;
  private readonly hasExplicitClient: boolean;

  constructor(
    redisClient?: Redis | null,
    private readonly linkRepo: TelegramLinkRepository = telegramLinkRepo
  ) {
    this.hasExplicitClient = redisClient !== undefined;
    this.redisClient = redisClient !== undefined ? redisClient : redis;
  }

  private getConfiguredRedis(operation: string): Redis {
    if (!this.redisClient || (!this.hasExplicitClient && !process.env.REDIS_URL?.trim())) {
      const error = new Error(`Redis client unavailable during TelegramEnrollmentService.${operation}`);
      Sentry.captureException(error, {
        tags: { module: 'communications', component: 'telegram-enrollment', operation },
      });
      throw new TelegramEnrollmentUnavailableError(error.message);
    }
    return this.redisClient;
  }

  private reportRedisError(operation: string, err: unknown): never {
    const error = err instanceof Error ? err : new Error(String(err));
    Sentry.captureException(error, {
      tags: { module: 'communications', component: 'telegram-enrollment', operation },
    });
    throw new TelegramEnrollmentUnavailableError(
      `Telegram enrollment store failed during ${operation}: ${error.message}`
    );
  }

  async createEnrollmentToken(
    input: TelegramEnrollmentPayload
  ): Promise<{ token: string; expiresInSeconds: number }> {
    const validated = TelegramEnrollmentPayloadSchema.parse(input);
    const client = this.getConfiguredRedis('createEnrollmentToken');
    const token = crypto.randomBytes(24).toString('base64url');
    const key = `${TELEGRAM_ENROLLMENT_KEY_PREFIX}${token}`;

    try {
      await client.set(key, JSON.stringify(validated), 'EX', TELEGRAM_ENROLLMENT_TTL_SECONDS);
      return { token, expiresInSeconds: TELEGRAM_ENROLLMENT_TTL_SECONDS };
    } catch (err) {
      this.reportRedisError('createEnrollmentToken', err);
    }
  }

  private async atomicConsumeRedisKey(client: Redis, key: string): Promise<string | null> {
    if (typeof (client as unknown as { getdel?: unknown }).getdel === 'function') {
      return client.getdel(key);
    }

    if (typeof (client as unknown as { eval?: unknown }).eval === 'function') {
      const result = await client.eval(
        "local v = redis.call('GET', KEYS[1]); if v then redis.call('DEL', KEYS[1]); end; return v",
        1,
        key
      );
      return typeof result === 'string' ? result : null;
    }

    throw new Error('Redis client must support atomic getdel or eval for enrollment consumption');
  }

  async consumeStartToken(input: {
    token: string;
    chatId: string;
    telegramUsername?: string | null;
  }): Promise<{ link: CommunicationTelegramLinkEntity; enrollment: TelegramEnrollmentPayload }> {
    const trimmedToken = input.token.trim();
    if (!trimmedToken) {
      throw new TelegramEnrollmentTokenInvalidError('Missing Telegram /start enrollment token');
    }

    const client = this.getConfiguredRedis('consumeStartToken');
    const key = `${TELEGRAM_ENROLLMENT_KEY_PREFIX}${trimmedToken}`;

    let rawPayload: string | null;
    try {
      rawPayload = await this.atomicConsumeRedisKey(client, key);
    } catch (err) {
      this.reportRedisError('consumeStartToken', err);
    }

    if (!rawPayload) {
      throw new TelegramEnrollmentTokenInvalidError(
        'Telegram /start enrollment token is expired, invalid, or already used'
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawPayload);
    } catch {
      throw new TelegramEnrollmentTokenInvalidError(
        'Malformed Telegram enrollment payload in Redis'
      );
    }

    const parsed = TelegramEnrollmentPayloadSchema.safeParse(parsedJson);
    if (!parsed.success) {
      throw new TelegramEnrollmentTokenInvalidError(
        'Telegram enrollment payload failed schema validation'
      );
    }

    const link = await this.linkRepo.upsertLink({
      tenantId: parsed.data.tenantId,
      patientId: parsed.data.patientId,
      chatId: input.chatId,
      telegramUsername: input.telegramUsername ?? null,
      providerAccountId: parsed.data.providerAccountId ?? null,
    });

    return { link, enrollment: parsed.data };
  }
}

export const telegramEnrollmentService = new TelegramEnrollmentService();
