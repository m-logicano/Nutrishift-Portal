import { describe, it, expect, beforeEach } from 'vitest';
import { PROVIDER_TYPES } from '@/config/communications';
import { SmtpConfigSchema } from '@/modules/communications/domain/provider-account.types';
import {
  PROVIDER_FIELD_SCHEMAS,
  buildInitialProviderConfig,
  setNestedFieldValue,
} from '@/modules/communications/domain/provider-field-schemas';
import { providerMetadataRepo } from '@/modules/communications/infrastructure/provider-metadata.repo';
import {
  seedProviderMetadata,
  buildPlatformProvidersMetadata,
} from '@/server/db/seed-provider-metadata';

describe('Provider Catalog Metadata Repository & Seeder (US5)', () => {
  beforeEach(() => {
    providerMetadataRepo.clear();
  });

  it('seeds all 9 implemented platform providers and preserves priority ordering', async () => {
    const metadata = buildPlatformProvidersMetadata();
    const count = await seedProviderMetadata();
    expect(count).toBe(9);
    expect(count).toBe(metadata.length);
    expect(PROVIDER_TYPES).toHaveLength(9);

    const activeList = await providerMetadataRepo.listActiveProviders();
    expect(activeList.length).toBe(9);

    const types = activeList.map((p) => p.name);
    for (const unimplemented of ['unifonic', 'infobip', 'sendgrid', 'fcm']) {
      expect(types).not.toContain(unimplemented);
    }

    const smtp = activeList.find((p) => p.name === 'smtp');
    expect(smtp).toBeDefined();
    expect(smtp?.base_url).not.toContain('localhost');

    let smtpConfig = buildInitialProviderConfig('smtp');
    smtpConfig = setNestedFieldValue(smtpConfig, 'host', 'mail.nutri-shift.com');
    smtpConfig = setNestedFieldValue(smtpConfig, 'auth.user', 'no-reply@nutri-shift.com');
    smtpConfig = setNestedFieldValue(smtpConfig, 'auth.pass', 'secret-pass');
    smtpConfig = setNestedFieldValue(smtpConfig, 'fromEmail', 'no-reply@nutri-shift.com');
    smtpConfig = setNestedFieldValue(smtpConfig, 'fromName', 'Nutrishift');
    const parsed = SmtpConfigSchema.parse(smtpConfig);
    expect(parsed.port).toBe(465);
    expect(parsed.secure).toBe(true);
    expect(PROVIDER_FIELD_SCHEMAS.smtp.fields.map((f) => f.key)).toContain('auth.user');

    // Verify ordering: priority 1 (meta_whatsapp) comes before priority 50 (chatwoot)
    expect(activeList[0].name).toBe('meta_whatsapp');
    expect(activeList[1].name).toBe('evolution_api');
    expect(activeList[activeList.length - 1].name).toBe('chatwoot');
  });

  it('runs idempotently without creating duplicate entries', async () => {
    await seedProviderMetadata();
    await seedProviderMetadata(); // Run second time

    const activeList = await providerMetadataRepo.listActiveProviders();
    expect(activeList.length).toBe(9);

    const meta = await providerMetadataRepo.findByName('meta_whatsapp');
    expect(meta).not.toBeNull();
    expect(meta?.display_name).toBe('Meta WhatsApp Cloud API');
    expect(meta?.supported_channels).toEqual(['whatsapp']);
  });

  it('finds provider metadata by unique name', async () => {
    await seedProviderMetadata();

    const telegram = await providerMetadataRepo.findByName('telegram_bot');
    expect(telegram).not.toBeNull();
    expect(telegram?.name).toBe('telegram_bot');
    expect(telegram?.display_name).toBe('Telegram Bot API');
    expect(telegram?.supported_channels).toEqual(['telegram']);
  });
});
