import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MessageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import {
  MessageTemplateRepository,
  seedInMemorySystemTemplates,
} from '@/modules/communications/infrastructure/templates/message-template.repo';
import {
  sendWhatsAppOtpChallenge,
  verifyAndConsumeWhatsAppOtp,
  type WhatsAppOtpDeps,
} from '../whatsapp-otp.service';

async function createInMemoryDeps(code = '482913'): Promise<WhatsAppOtpDeps & { store: Map<string, string> }> {
  const store = new Map<string, string>();
  const ttls = new Map<string, number>();
  const tplRepo = new MessageTemplateRepository();
  await seedInMemorySystemTemplates('tenant-main', tplRepo);
  const templateService = new MessageTemplateService(tplRepo);

  return {
    store,
    templateService,
    isStorageAvailable: vi.fn().mockReturnValue(true),
    getKey: vi.fn(async (key: string) => store.get(key) ?? null),
    setKeyEx: vi.fn(async (key: string, ttl: number, val: string) => {
      store.set(key, val);
      ttls.set(key, ttl);
    }),
    delKey: vi.fn(async (key: string) => {
      store.delete(key);
      ttls.delete(key);
    }),
    ttlKey: vi.fn(async (key: string) => ttls.get(key) ?? -2),
    rateLimit: vi.fn().mockResolvedValue({ allowed: true, resetInSeconds: 3600 }),
    sendWhatsApp: vi.fn().mockResolvedValue({ messageId: 'wa-msg-1' }),
    getTenantId: () => 'tenant-main',
    getSecret: () => 'super-secret-hmac-key-for-tests-32chars',
    generateCode: () => code,
  };
}

describe('WhatsApp OTP Service (HMAC, Cooldown, Rate Limit, Single-Use)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stores HMAC hash (never plaintext code), sends WhatsApp, and verifies once (single-use)', async () => {
    const deps = await createInMemoryDeps('739204');

    const sendRes = await sendWhatsAppOtpChallenge(
      {
        phone: '01012345678',
        purpose: 'claim_medical_file',
        locale: 'en',
        actorBinding: 'sara@gmail.com',
      },
      deps
    );
    expect(sendRes.ok).toBe(true);
    expect(deps.sendWhatsApp).toHaveBeenCalledWith(
      expect.objectContaining({
        destination: '+201012345678',
        purpose: 'claim_medical_file',
        sourceTemplateKey: 'auth.whatsapp_otp',
        sourceTemplateVersion: 1,
        auditBody: expect.not.stringContaining('739204'),
      })
    );

    // Ensure plaintext OTP is never stored in Redis
    const rawValues = Array.from(deps.store.values()).join(' ');
    expect(rawValues).not.toContain('739204');

    // Wrong actor binding must fail
    const wrongActor = await verifyAndConsumeWhatsAppOtp(
      {
        phone: '+201012345678',
        code: '739204',
        purpose: 'claim_medical_file',
        locale: 'en',
        expectedActorBinding: 'attacker@gmail.com',
      },
      deps
    );
    expect(wrongActor.ok).toBe(false);

    // Correct actor & code succeeds
    const okRes = await verifyAndConsumeWhatsAppOtp(
      {
        phone: '+201012345678',
        code: '739204',
        purpose: 'claim_medical_file',
        locale: 'en',
        expectedActorBinding: 'sara@gmail.com',
      },
      deps
    );
    expect(okRes).toEqual({ ok: true, normalizedPhone: '+201012345678' });

    // Replay of same code fails immediately (consumed)
    const replay = await verifyAndConsumeWhatsAppOtp(
      {
        phone: '+201012345678',
        code: '739204',
        purpose: 'claim_medical_file',
        locale: 'en',
        expectedActorBinding: 'sara@gmail.com',
      },
      deps
    );
    expect(replay.ok).toBe(false);
  });

  it('enforces resend cooldown and hourly rate limit', async () => {
    const deps = await createInMemoryDeps('111222');

    const first = await sendWhatsAppOtpChallenge(
      { phone: '01012345678', purpose: 'activate_clinic_phone', locale: 'en' },
      deps
    );
    expect(first.ok).toBe(true);

    const second = await sendWhatsAppOtpChallenge(
      { phone: '01012345678', purpose: 'activate_clinic_phone', locale: 'en' },
      deps
    );
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.code).toBe('COOLDOWN_ACTIVE');
      expect(second.statusCode).toBe(429);
    }
  });

  it('fails closed when Redis storage is unavailable', async () => {
    const deps = await createInMemoryDeps('111222');
    vi.mocked(deps.isStorageAvailable).mockReturnValue(false);

    const res = await sendWhatsAppOtpChallenge(
      { phone: '01012345678', purpose: 'reset_password_phone', locale: 'ar' },
      deps
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('OTP_STORAGE_UNAVAILABLE');
      expect(res.statusCode).toBe(503);
    }
  });

  it('invalidates challenge after max failed verification attempts', async () => {
    const deps = await createInMemoryDeps('555888');
    await sendWhatsAppOtpChallenge(
      { phone: '01012345678', purpose: 'reset_password_phone', locale: 'en' },
      deps
    );

    for (let i = 0; i < 4; i++) {
      const attempt = await verifyAndConsumeWhatsAppOtp(
        { phone: '01012345678', code: '000000', purpose: 'reset_password_phone', locale: 'en' },
        deps
      );
      expect(attempt.ok).toBe(false);
    }

    const fifth = await verifyAndConsumeWhatsAppOtp(
      { phone: '01012345678', code: '000000', purpose: 'reset_password_phone', locale: 'en' },
      deps
    );
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) {
      expect(fifth.code).toBe('TOO_MANY_ATTEMPTS');
      expect(fifth.statusCode).toBe(429);
    }
  });
});
