import fs from 'node:fs';
import path from 'node:path';
import { getMariaDbPool } from '@/server/db/pool';
import { tenantRepository } from '@/modules/tenants/infrastructure/tenant.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';

export interface SeedPlatformDefaultsResult {
  tenantSeeded: {
    tenantId: string;
    companyName: string;
    backendStrategy: string;
  };
  providersSeeded: Array<{
    providerType: string;
    channel: string;
    accountName: string;
  }>;
  providersSkipped: Array<{
    providerType: string;
    reason: string;
  }>;
}

export async function seedPlatformDefaults(): Promise<SeedPlatformDefaultsResult> {
  const pool = getMariaDbPool();

  // 1. Run DDL migrations if pool is active
  if (pool) {
    const migrationsDir = path.join(process.cwd(), 'src/server/db/migrations');
    const migrationFiles = [
      '024-create-portal-tenants.sql',
      '024-add-message-body-and-index.sql',
    ];

    for (const file of migrationFiles) {
      const fullPath = path.join(migrationsDir, file);
      if (fs.existsSync(fullPath)) {
        const sql = fs.readFileSync(fullPath, 'utf8');
        const statements = sql
          .split(/;\s*$/m)
          .map((s) => s.trim())
          .filter((s) => s.length > 0 && !s.startsWith('--'));

        for (const statement of statements) {
          try {
            await pool.query(statement);
          } catch (err) {
            console.warn(`[Migration Warning] ${file}:`, (err as Error).message);
          }
        }
      }
    }
  }

  // 2. Seed default root tenant
  const defaultTenantId = 'nutrishift';
  const defaultCompanyName = process.env.ERPNEXT_DEFAULT_COMPANY || 'Nutrishift LLC';
  const tenant = await tenantRepository.saveTenant({
    id: defaultTenantId,
    name: 'Nutrishift Clinic Network',
    slug: 'nutrishift',
    isActive: true,
    backendStrategy: 'single_db_company',
    erpnextCompanyName: defaultCompanyName,
  });

  const providersSeeded: SeedPlatformDefaultsResult['providersSeeded'] = [];
  const providersSkipped: SeedPlatformDefaultsResult['providersSkipped'] = [];

  // 3. Meta WhatsApp Platform Fallback
  const waToken = process.env.META_WHATSAPP_ACCESS_TOKEN;
  const waPhoneId = process.env.META_WHATSAPP_PHONE_NUMBER_ID;
  const waWabaId = process.env.META_WHATSAPP_WABA_ID;
  if (waToken && waPhoneId && waWabaId) {
    const candidates = await providerAccountRepo.findCandidates('whatsapp', null, null);
    const existing = candidates.find(
      (a) => !a.tenant_id && !a.user_id && a.provider_type === 'meta_whatsapp'
    );

    if (!existing) {
      await providerAccountRepo.saveAccount({
        tenantId: null,
        userId: null,
        channel: 'whatsapp',
        providerType: 'meta_whatsapp',
        accountName: 'Meta WhatsApp Platform Default',
        senderIdentity: waPhoneId,
        unencryptedConfig: {
          accessToken: waToken,
          phoneNumberId: waPhoneId,
          wabaId: waWabaId,
        },
        isDefault: true,
        priority: 10,
      });
      providersSeeded.push({
        providerType: 'meta_whatsapp',
        channel: 'whatsapp',
        accountName: 'Meta WhatsApp Platform Default',
      });
    } else {
      providersSkipped.push({
        providerType: 'meta_whatsapp',
        reason: 'Account already seeded (idempotent)',
      });
    }
  } else {
    providersSkipped.push({
      providerType: 'meta_whatsapp',
      reason: 'META_WHATSAPP_ACCESS_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID, or META_WHATSAPP_WABA_ID not set',
    });
  }

  // 4. Twilio SMS Platform Fallback
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioAuth = process.env.TWILIO_AUTH_TOKEN;
  const twilioPhone = process.env.TWILIO_PHONE_NUMBER || '+15005550006';
  if (twilioSid && twilioAuth) {
    const candidates = await providerAccountRepo.findCandidates('sms', null, null);
    const existing = candidates.find(
      (a) => !a.tenant_id && !a.user_id && a.provider_type === 'twilio_sms'
    );

    if (!existing) {
      await providerAccountRepo.saveAccount({
        tenantId: null,
        userId: null,
        channel: 'sms',
        providerType: 'twilio_sms',
        accountName: 'Twilio SMS Platform Default',
        senderIdentity: twilioPhone,
        unencryptedConfig: {
          accountSid: twilioSid,
          authToken: twilioAuth,
          fromNumber: twilioPhone,
        },
        isDefault: true,
        priority: 10,
      });
      providersSeeded.push({
        providerType: 'twilio_sms',
        channel: 'sms',
        accountName: 'Twilio SMS Platform Default',
      });
    } else {
      providersSkipped.push({
        providerType: 'twilio_sms',
        reason: 'Account already seeded (idempotent)',
      });
    }
  } else {
    providersSkipped.push({
      providerType: 'twilio_sms',
      reason: 'TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN not set',
    });
  }

  // 5. Resend Email Platform Fallback
  const resendKey = process.env.RESEND_API_KEY;
  const resendFrom = process.env.RESEND_FROM_EMAIL || 'no-reply@nutrishift.com';
  if (resendKey) {
    const candidates = await providerAccountRepo.findCandidates('email', null, null);
    const existing = candidates.find(
      (a) => !a.tenant_id && !a.user_id && a.provider_type === 'resend'
    );

    if (!existing) {
      await providerAccountRepo.saveAccount({
        tenantId: null,
        userId: null,
        channel: 'email',
        providerType: 'resend',
        accountName: 'Resend Email Platform Default',
        senderIdentity: resendFrom,
        unencryptedConfig: {
          apiKey: resendKey,
          fromEmail: resendFrom,
          fromName: 'Nutrishift',
        },
        isDefault: true,
        priority: 10,
      });
      providersSeeded.push({
        providerType: 'resend',
        channel: 'email',
        accountName: 'Resend Email Platform Default',
      });
    } else {
      providersSkipped.push({
        providerType: 'resend',
        reason: 'Account already seeded (idempotent)',
      });
    }
  } else {
    providersSkipped.push({
      providerType: 'resend',
      reason: 'RESEND_API_KEY not set',
    });
  }

  return {
    tenantSeeded: {
      tenantId: tenant.id,
      companyName: tenant.erpnextCompanyName || defaultCompanyName,
      backendStrategy: tenant.backendStrategy,
    },
    providersSeeded,
    providersSkipped,
  };
}

// CLI runner
if (
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].includes('seed-platform-defaults')
) {
  seedPlatformDefaults()
    .then((result) => {
      console.log('✅ Platform defaults seeded successfully:');
      console.log(JSON.stringify(result, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Failed to seed platform defaults:', err);
      process.exit(1);
    });
}
