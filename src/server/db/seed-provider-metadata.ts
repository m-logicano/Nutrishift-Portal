import {
  providerMetadataRepo,
  UpsertProviderMetadataInput,
} from '@/modules/communications/infrastructure/provider-metadata.repo';

function resolveSmtpCatalogBaseUrl(): string {
  const host = process.env.SMTP_HOST?.trim();
  const port = process.env.SMTP_PORT?.trim();
  const secure = process.env.SMTP_SECURE?.trim() !== 'false';
  if (host && port) {
    return `${secure ? 'smtps' : 'smtp'}://${host}:${port}`;
  }
  return 'smtp://configured-per-account';
}

export function buildPlatformProvidersMetadata(): UpsertProviderMetadataInput[] {
  return [
    {
      name: 'meta_whatsapp',
      displayName: 'Meta WhatsApp Cloud API',
      baseUrl: 'https://graph.facebook.com/v21.0',
      supportedChannels: ['whatsapp'],
      documentationUrl: 'https://developers.facebook.com/docs/whatsapp/cloud-api',
      priority: 1,
      isActive: true,
    },
    {
      name: 'evolution_api',
      displayName: 'Evolution API WhatsApp (Self-Hosted VPS)',
      baseUrl: 'https://evolution.mdibridge.com',
      supportedChannels: ['whatsapp'],
      documentationUrl: 'https://doc.evolution-api.com',
      priority: 2,
      isActive: true,
    },
    {
      name: 'telegram_bot',
      displayName: 'Telegram Bot API',
      baseUrl: 'https://api.telegram.org',
      supportedChannels: ['telegram'],
      documentationUrl: 'https://core.telegram.org/bots/api',
      priority: 3,
      isActive: true,
    },
    {
      name: 'resend',
      displayName: 'Resend Transactional Email',
      baseUrl: 'https://api.resend.com',
      supportedChannels: ['email'],
      documentationUrl: 'https://resend.com/docs',
      priority: 5,
      isActive: true,
    },
    {
      name: 'twilio_whatsapp',
      displayName: 'Twilio WhatsApp API',
      baseUrl: 'https://api.twilio.com/2010-04-01',
      supportedChannels: ['whatsapp'],
      documentationUrl: 'https://www.twilio.com/docs/whatsapp',
      priority: 10,
      isActive: true,
    },
    {
      name: 'twilio_sms',
      displayName: 'Twilio Programmable SMS',
      baseUrl: 'https://api.twilio.com/2010-04-01',
      supportedChannels: ['sms'],
      documentationUrl: 'https://www.twilio.com/docs/sms',
      priority: 10,
      isActive: true,
    },
    {
      name: 'generic_http_sms',
      displayName: 'Generic HTTP / REST SMS Gateway',
      baseUrl: 'https://api.sms-gateway.com',
      supportedChannels: ['sms'],
      documentationUrl: null,
      priority: 20,
      isActive: true,
    },
    {
      name: 'smtp',
      displayName: 'Custom SMTP Server Transport',
      baseUrl: resolveSmtpCatalogBaseUrl(),
      supportedChannels: ['email'],
      documentationUrl: null,
      priority: 30,
      isActive: true,
    },
    {
      name: 'chatwoot',
      displayName: 'Chatwoot Omnichannel CRM Suite',
      baseUrl: 'https://chatwoot.mdibridge.com',
      supportedChannels: ['whatsapp'],
      documentationUrl: 'https://www.chatwoot.com/docs',
      priority: 50,
      isActive: true,
    },
  ];
}

export const PLATFORM_PROVIDERS_METADATA: UpsertProviderMetadataInput[] =
  buildPlatformProvidersMetadata();

export async function seedProviderMetadata(): Promise<number> {
  const catalog = buildPlatformProvidersMetadata();
  let seededCount = 0;
  for (const metadata of catalog) {
    await providerMetadataRepo.upsertProvider(metadata);
    seededCount++;
  }
  return seededCount;
}
