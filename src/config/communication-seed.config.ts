import type { CommunicationChannel, CommunicationProviderType } from '@/config/communications';

/**
 * Declarative seed definition for a Communication Provider Account.
 * Builds platform Vault credentials strictly from configured environment variables
 * with zero hardcoded email, domain, phone, or handle fallbacks.
 */
export interface ProviderAccountSeedDefinition {
  tenantId: string | null;           // null = Platform Global fallback; string = specific tenant/clinic
  branchId?: string | null;
  userId?: string | null;            // Physician BYOK if set
  channel: CommunicationChannel;
  providerType: CommunicationProviderType;
  accountName: string;
  senderIdentity: string;
  credentials: Record<string, unknown>; // Encrypted with AES-256-GCM before database insertion
  isDefault: boolean;
  priority: number;                  // Lower number = higher priority
  rateLimitPerMinute?: number | null;
}

export const SUPPORTED_SEED_PROVIDERS = [
  'meta_whatsapp',
  'twilio_sms',
  'smtp',
  'resend',
  'evolution_api',
  'telegram_bot',
  'chatwoot',
] as const;

function parseStrictBooleanEnv(rawValue: string, envName: string): boolean {
  const normalized = rawValue.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw new Error(`[communication-seed] Invalid boolean value for ${envName}: "${rawValue}"`);
}

function buildSmtpSeed(): ProviderAccountSeedDefinition | null {
  const host = process.env.SMTP_HOST?.trim();
  const portRaw = process.env.SMTP_PORT?.trim();
  const secureRaw = process.env.SMTP_SECURE?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const fromEmail = process.env.SMTP_FROM_EMAIL?.trim();
  const fromName = process.env.SMTP_FROM_NAME?.trim();

  if (!host || !portRaw || !secureRaw || !user || !pass || !fromEmail || !fromName) {
    return null;
  }

  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`[communication-seed] Invalid SMTP_PORT value: "${portRaw}"`);
  }

  return {
    tenantId: null,
    channel: 'email',
    providerType: 'smtp',
    accountName: 'Custom SMTP Platform Default',
    senderIdentity: fromEmail,
    credentials: {
      host,
      port,
      secure: parseStrictBooleanEnv(secureRaw, 'SMTP_SECURE'),
      auth: {
        user,
        pass,
      },
      fromEmail,
      fromName,
    },
    isDefault: true,
    priority: 1,
  };
}

/**
 * Resolves declarative seed definitions strictly from configured environment variables.
 */
export function getPlatformSeedDefinitions(): ProviderAccountSeedDefinition[] {
  const seeds: ProviderAccountSeedDefinition[] = [];

  // 1. Meta WhatsApp (Global Tier 4 Platform Fallback)
  const waToken = process.env.META_WHATSAPP_ACCESS_TOKEN?.trim();
  const waPhoneId = process.env.META_WHATSAPP_PHONE_NUMBER_ID?.trim();
  const waWabaId = process.env.META_WHATSAPP_WABA_ID?.trim();
  if (waToken && waPhoneId && waWabaId) {
    const appSecret = process.env.META_APP_SECRET?.trim();
    const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();
    seeds.push({
      tenantId: null,
      channel: 'whatsapp',
      providerType: 'meta_whatsapp',
      accountName: 'Meta WhatsApp Platform Default',
      senderIdentity: waPhoneId,
      credentials: {
        accessToken: waToken,
        phoneNumberId: waPhoneId,
        wabaId: waWabaId,
        ...(appSecret ? { appSecret } : {}),
        ...(verifyToken ? { verifyToken } : {}),
      },
      isDefault: true,
      priority: 10,
    });
  }

  // 2. Twilio SMS (Global Tier 4 Platform Fallback)
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioAuth = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioPhone = process.env.TWILIO_PHONE_NUMBER?.trim();
  if (twilioSid && twilioAuth && twilioPhone) {
    seeds.push({
      tenantId: null,
      channel: 'sms',
      providerType: 'twilio_sms',
      accountName: 'Twilio SMS Platform Default',
      senderIdentity: twilioPhone,
      credentials: {
        accountSid: twilioSid,
        authToken: twilioAuth,
        fromNumber: twilioPhone,
      },
      isDefault: true,
      priority: 10,
    });
  }

  // 3. Primary Custom SMTP Transport (mail.nutri-shift.com:465 SMTPS when configured)
  const smtpSeed = buildSmtpSeed();
  if (smtpSeed) {
    seeds.push(smtpSeed);
  }

  // 4. Resend Email (Secondary / Configured Transactional Email)
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const resendFrom = process.env.RESEND_FROM_EMAIL?.trim();
  const resendFromName = process.env.RESEND_FROM_NAME?.trim();
  if (resendKey && resendFrom && resendFromName) {
    seeds.push({
      tenantId: null,
      channel: 'email',
      providerType: 'resend',
      accountName: 'Resend Email Platform Default',
      senderIdentity: resendFrom,
      credentials: {
        apiKey: resendKey,
        fromEmail: resendFrom,
        fromName: resendFromName,
      },
      isDefault: !smtpSeed,
      priority: smtpSeed ? 10 : 1,
    });
  }

  // 5. Evolution API (Self-Hosted WhatsApp VPS - Primary Clinic Line)
  const evoBaseUrl = process.env.EVOLUTION_API_BASE_URL?.trim();
  const evoApiKey = process.env.EVOLUTION_API_KEY?.trim();
  const evoInstance = process.env.EVOLUTION_API_INSTANCE?.trim();
  const evoPhone = process.env.EVOLUTION_SENDER_PHONE?.trim() || evoInstance;
  if (evoBaseUrl && evoApiKey && evoPhone && evoInstance) {
    const evoWebhookSecret = process.env.EVOLUTION_WEBHOOK_SECRET?.trim();
    seeds.push({
      tenantId: null,
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Evo-Api-Nutrishift-Vf-WaBusiness-Eg',
      senderIdentity: evoPhone,
      credentials: {
        baseUrl: evoBaseUrl,
        apiKey: evoApiKey,
        instanceName: evoInstance,
        ...(evoWebhookSecret ? { webhookSecret: evoWebhookSecret } : {}),
      },
      isDefault: true,
      priority: 1,
      rateLimitPerMinute: 25,
    });
  }

  // 6. Telegram Bot API
  const tgToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const tgUsername = process.env.TELEGRAM_BOT_USERNAME?.trim();
  if (tgToken && tgUsername) {
    const tgSecretToken = process.env.TELEGRAM_BOT_SECRET_TOKEN?.trim();
    seeds.push({
      tenantId: null,
      channel: 'telegram',
      providerType: 'telegram_bot',
      accountName: 'Telegram Bot Platform Default',
      senderIdentity: tgUsername,
      credentials: {
        botToken: tgToken,
        parseMode: 'HTML',
        ...(tgSecretToken ? { secretToken: tgSecretToken } : {}),
      },
      isDefault: true,
      priority: 1,
    });
  }

  // 7. Chatwoot Omnichannel Inbox
  const cwBase = process.env.CHATWOOT_BASE_URL?.trim();
  const cwToken = process.env.CHATWOOT_API_TOKEN?.trim();
  const cwAccount = process.env.CHATWOOT_ACCOUNT_ID?.trim();
  if (cwBase && cwToken && cwAccount) {
    const cwWebhookSecret = process.env.CHATWOOT_WEBHOOK_SECRET?.trim();
    seeds.push({
      tenantId: null,
      channel: 'whatsapp',
      providerType: 'chatwoot',
      accountName: 'Chatwoot Omnichannel Default',
      senderIdentity: 'chatwoot',
      credentials: {
        baseUrl: cwBase,
        apiAccessToken: cwToken,
        accountId: Number(cwAccount),
        ...(cwWebhookSecret ? { webhookSecret: cwWebhookSecret } : {}),
      },
      isDefault: false,
      priority: 50,
    });
  }

  return seeds;
}
