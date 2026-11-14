import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const redisState = vi.hoisted(() => ({
  store: new Map<string, { value: string; ttl: number }>(),
  mockClient: {
    set: vi.fn(async (key: string, value: string, _ex: string, ttl: number) => {
      redisState.store.set(key, { value, ttl });
      return 'OK';
    }),
    getdel: vi.fn(async (key: string) => {
      const entry = redisState.store.get(key);
      if (!entry) return null;
      redisState.store.delete(key);
      return entry.value;
    }),
  },
}));

vi.mock('@/lib/redis/client', () => ({
  redis: redisState.mockClient,
  getRedisPublisher: () => redisState.mockClient,
  getRedisSubscriber: () => redisState.mockClient,
}));

import { POST } from '@/app/api/webhooks/communications/telegram_bot/route';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { telegramLinkRepo } from '@/modules/communications/infrastructure/telegram-link.repo';
import {
  TELEGRAM_ENROLLMENT_KEY_PREFIX,
  TELEGRAM_ENROLLMENT_TTL_SECONDS,
  telegramEnrollmentService,
} from '@/modules/communications/application/telegram-enrollment.service';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';

describe('Telegram Bot Webhook & /start Deep-Linking (US3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    redisState.store.clear();
    communicationMessageRepo.clear();
    providerAccountRepo.clear();
    telegramLinkRepo.clear();
    process.env.REDIS_URL = 'redis://127.0.0.1:6379';
    process.env.COMMUNICATION_VAULT_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    delete process.env.TELEGRAM_BOT_SECRET_TOKEN;
  });

  it('returns 503 when Telegram secret token is not configured in env or Vault', async () => {
    const req = new NextRequest('http://localhost:3000/api/webhooks/communications/telegram_bot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ update_id: 1 }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it('rejects request without valid secret token header (401)', async () => {
    process.env.TELEGRAM_BOT_SECRET_TOKEN = 'secret_telegram_token_xyz';

    const req = new NextRequest('http://localhost:3000/api/webhooks/communications/telegram_bot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': 'wrong' },
      body: JSON.stringify({ update_id: 1 }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('consumes 24h Redis /start enrollment token atomically, persists link, and rejects replay', async () => {
    process.env.TELEGRAM_BOT_SECRET_TOKEN = 'secret_telegram_token_xyz';

    const { token, expiresInSeconds } = await telegramEnrollmentService.createEnrollmentToken({
      tenantId: 'clinic_cairo',
      patientId: 'pat_99',
      providerAccountId: 'acc_tg_cairo',
    });
    expect(expiresInSeconds).toBe(TELEGRAM_ENROLLMENT_TTL_SECONDS);
    expect(redisState.store.get(`${TELEGRAM_ENROLLMENT_KEY_PREFIX}${token}`)?.ttl).toBe(86400);

    const makeStartReq = (startText: string) =>
      new NextRequest('http://localhost:3000/api/webhooks/communications/telegram_bot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-bot-api-secret-token': 'secret_telegram_token_xyz',
        },
        body: JSON.stringify({
          update_id: 1001,
          message: {
            message_id: 1,
            from: { id: 987654321, first_name: 'Omar', username: 'omartest' },
            chat: { id: 987654321, type: 'private' },
            date: 1700000000,
            text: startText,
          },
        }),
      });

    const res = await POST(makeStartReq(`/start ${token}`));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toMatchObject({
      success: true,
      action: 'ENROLLMENT_PROCESSED',
      tenantId: 'clinic_cairo',
      patientId: 'pat_99',
      chatId: '987654321',
    });

    // Redis key consumed atomically & DB link saved
    expect(redisState.store.has(`${TELEGRAM_ENROLLMENT_KEY_PREFIX}${token}`)).toBe(false);
    const link = await telegramLinkRepo.findByPatient('clinic_cairo', 'pat_99');
    expect(link?.chat_id).toBe('987654321');
    expect(link?.telegram_username).toBe('omartest');

    // Replay or forged token rejected without DB mutation
    const replayRes = await POST(makeStartReq(`/start ${token}`));
    expect(replayRes.status).toBe(400);
    expect((await replayRes.json()).code).toBe('INVALID_OR_EXPIRED_ENROLLMENT_TOKEN');

    const badRes = await POST(makeStartReq('/start expired_unknown_token'));
    expect(badRes.status).toBe(400);
    expect(await telegramLinkRepo.findTenantByChatId('111111')).toBeNull();
  });

  it('rejects inbound message from unlinked Telegram chat_id with 422 TENANT_UNRESOLVED', async () => {
    process.env.TELEGRAM_BOT_SECRET_TOKEN = 'secret_telegram_token_xyz';

    const req = new NextRequest('http://localhost:3000/api/webhooks/communications/telegram_bot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-telegram-bot-api-secret-token': 'secret_telegram_token_xyz',
      },
      body: JSON.stringify({
        update_id: 1009,
        message: {
          message_id: 99,
          from: { id: 555666777, first_name: 'Unknown' },
          chat: { id: 555666777, type: 'private' },
          date: 1700000010,
          text: 'Unlinked message',
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(422);
    expect((await res.json()).code).toBe('TENANT_UNRESOLVED');
  });

  it('ingests inbound chat message for enrolled chat_id, publishes SSE, and suppresses EC-003 duplicates', async () => {
    process.env.TELEGRAM_BOT_SECRET_TOKEN = 'secret_telegram_token_xyz';
    const publishSpy = vi.spyOn(notificationSseBroker, 'publish').mockResolvedValue(undefined);

    await telegramLinkRepo.upsertLink({
      tenantId: 'clinic_cairo',
      patientId: 'pat_99',
      chatId: '987654321',
      providerAccountId: 'acc_tg_cairo',
    });

    const payload = {
      update_id: 1002,
      message: {
        message_id: 2,
        from: { id: 987654321, first_name: 'Omar' },
        chat: { id: 987654321, type: 'private' },
        date: 1700000005,
        text: 'مرحبا، هل الموعد مؤكد؟',
      },
    };

    const makeReq = () =>
      new NextRequest('http://localhost:3000/api/webhooks/communications/telegram_bot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-bot-api-secret-token': 'secret_telegram_token_xyz',
        },
        body: JSON.stringify(payload),
      });

    const res = await POST(makeReq());
    expect(res.status).toBe(200);

    const records = await communicationMessageRepo.findByRecipient('987654321');
    expect(records.length).toBe(1);
    expect(records[0].tenant_id).toBe('clinic_cairo');
    expect(records[0].channel).toBe('telegram');
    expect(records[0].body).toBe('مرحبا، هل الموعد مؤكد؟');
    expect(records[0].error_message).toBeNull();

    expect(publishSpy).toHaveBeenCalledWith(
      '987654321',
      expect.objectContaining({
        type: 'COMMUNICATION_INBOUND_RECEIVED',
        data: expect.objectContaining({
          tenantId: 'clinic_cairo',
          patientId: 'pat_99',
          channel: 'telegram',
          body: 'مرحبا، هل الموعد مؤكد؟',
        }),
      })
    );

    const dupRes = await POST(makeReq());
    expect(dupRes.status).toBe(200);
    expect(await dupRes.json()).toMatchObject({ received: true, duplicate: true });
    expect((await communicationMessageRepo.findByRecipient('987654321')).length).toBe(1);
  });
});
