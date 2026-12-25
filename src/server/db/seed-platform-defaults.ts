import fs from 'node:fs';
import path from 'node:path';
import { getMariaDbPool } from '@/server/db/pool';
import { tenantRepository } from '@/modules/tenants/infrastructure/tenant.repo';
import { tenantExternalTargetRepo } from '@/modules/integrations/infrastructure/tenant-external-target.repo';
import { EXTERNAL_SYNC_CONFIG, isExternalSyncEnabled } from '@/config/integrations';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import {
  getPlatformSeedDefinitions,
  SUPPORTED_SEED_PROVIDERS,
} from '@/config/communication-seed.config';
import { getPlatformTenantSeedConfig } from '@/config/organization';
import { seedProviderMetadata } from './seed-provider-metadata';
import { seedAssessmentCatalog, type SeedAssessmentCatalogResult } from './seed-assessment-catalog';
import { seedAiDefaults, type SeedAiDefaultsResult } from './seed-ai-defaults';
import { seedOccupations, type SeedOccupationsResult } from './seed-occupations';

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
  assessmentCatalogSeeded?: SeedAssessmentCatalogResult;
  aiPlatformSeeded?: SeedAiDefaultsResult;
  occupationsSeeded?: SeedOccupationsResult;
}

const MIGRATION_FILES = [
  '017-create-omnichannel-base-tables.sql',
  '024-create-portal-tenants.sql',
  '024-add-message-body-and-index.sql',
  '025-add-telegram-channel-enum.sql',
  '026-create-usage-stats-table.sql',
  '027-create-user-access-table.sql',
  '028-create-communication-providers-table.sql',
  '031-create-workflow-tables.sql',
  '032-comm-idempotency-and-telegram-links.sql',
  '033-create-service-reports-tables.sql',
  '034-create-patient-assessments-table.sql',
  '035-assessment-forms-and-rules.sql',
  '036-create-outbox-and-webhook-dedup-tables.sql',
  '037-create-clinical-action-rules.sql',
  '038-food-recall-extensions.sql',
  '039-google-forms-platform.sql',
  '040-seed-google-forms-food-recall-and-rule.sql',
  '041-update-primary-assessment-title.sql',
  '042-seed-3-symptoms-complaint-form-and-rules.sql',
  '043-set-all-seeded-rules-to-auto-attach-and-add-symptoms-consultation.sql',
  '044-inbody-collective-import-extensions.sql',
  '045-update-assessment-form-url-params.sql',
  '046-update-assessment-form-titles.sql',
  '047-create-investigations-tables.sql',
  '053-create-external-account-links.sql',
  '054-create-dynamic-ai-platform.sql',
  '056-create-occupations-catalog.sql',
] as const;

function parseSqlStatements(sql: string): string[] {
  const withoutComments = sql
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n');

  return withoutComments
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export async function seedPlatformDefaults(): Promise<SeedPlatformDefaultsResult> {
  const pool = getMariaDbPool();

  // 1. Run DDL migrations fail-loud on a dedicated connection (preserves SQL session @variables)
  if (pool) {
    const migrationsDir = path.join(process.cwd(), 'src/server/db/migrations');
    const conn = await pool.getConnection();
    try {
      for (const file of MIGRATION_FILES) {
        const fullPath = path.join(migrationsDir, file);
        if (!fs.existsSync(fullPath)) {
          throw new Error(`[seedPlatformDefaults] Missing required SQL migration file: ${fullPath}`);
        }
        const statements = parseSqlStatements(fs.readFileSync(fullPath, 'utf8'));
        for (const statement of statements) {
          await conn.query(statement);
        }
      }
    } finally {
      conn.release();
    }
  }

  // 2. Seed default root tenant strictly from config/env (no inline fallback literals)
  const tenantConfig = getPlatformTenantSeedConfig();
  const tenant = await tenantRepository.saveTenant({
    id: tenantConfig.id,
    name: tenantConfig.name,
    slug: tenantConfig.slug,
    isActive: true,
    backendStrategy: 'single_db_company',
    erpnextCompanyName: tenantConfig.companyName,
  });

  // 2.5 Seed active provider catalog metadata (9 implemented providers)
  await seedProviderMetadata();

  // 2.6 Seed optional MdiDiet external sync target when configured in environment
  const mdidietBaseUrl = process.env.MDIDIET_API_BASE_URL?.trim();
  const mdidietTenantId = process.env.MDIDIET_DEFAULT_TENANT_ID?.trim();
  if (mdidietBaseUrl && mdidietTenantId) {
    const parsedTimeout = Number(process.env.MDIDIET_SYNC_TIMEOUT_MS);
    await tenantExternalTargetRepo.upsertTarget({
      tenantId: tenant.id,
      targetSystem: 'mdidiet',
      baseUrl: mdidietBaseUrl,
      targetTenantId: mdidietTenantId,
      secretEnvKey: EXTERNAL_SYNC_CONFIG.mdidiet.defaultSecretEnvKey,
      timeoutMs:
        Number.isFinite(parsedTimeout) && parsedTimeout >= EXTERNAL_SYNC_CONFIG.timeouts.minMs
          ? parsedTimeout
          : EXTERNAL_SYNC_CONFIG.timeouts.defaultMs,
      isEnabled: isExternalSyncEnabled(),
    });
  }

  const providersSeeded: SeedPlatformDefaultsResult['providersSeeded'] = [];
  const providersSkipped: SeedPlatformDefaultsResult['providersSkipped'] = [];

  // 3. Declarative Provider Accounts Seeder
  const seedDefs = getPlatformSeedDefinitions();
  const configuredTypes = new Set(seedDefs.map((s) => s.providerType));

  for (const seedDef of seedDefs) {
    const candidates = await providerAccountRepo.findCandidates(
      seedDef.channel,
      seedDef.tenantId,
      seedDef.userId
    );
    const existing = candidates.find(
      (a) =>
        a.tenant_id === seedDef.tenantId &&
        a.user_id === (seedDef.userId || null) &&
        a.provider_type === seedDef.providerType &&
        a.account_name === seedDef.accountName
    );

    if (!existing) {
      await providerAccountRepo.saveAccount({
        tenantId: seedDef.tenantId,
        branchId: seedDef.branchId || null,
        userId: seedDef.userId || null,
        channel: seedDef.channel,
        providerType: seedDef.providerType,
        accountName: seedDef.accountName,
        senderIdentity: seedDef.senderIdentity,
        unencryptedConfig: seedDef.credentials,
        isDefault: seedDef.isDefault,
        priority: seedDef.priority,
        rateLimitPerMinute: seedDef.rateLimitPerMinute || null,
      });

      providersSeeded.push({
        providerType: seedDef.providerType,
        channel: seedDef.channel,
        accountName: seedDef.accountName,
      });
    } else {
      providersSkipped.push({
        providerType: seedDef.providerType,
        reason: 'Account already seeded (idempotent)',
      });
    }
  }

  for (const provType of SUPPORTED_SEED_PROVIDERS) {
    if (!configuredTypes.has(provType)) {
      providersSkipped.push({
        providerType: provType,
        reason: `Environment configuration missing for ${provType}`,
      });
    }
  }

  let assessmentCatalogSeeded: SeedAssessmentCatalogResult | undefined;
  try {
    assessmentCatalogSeeded = await seedAssessmentCatalog();
  } catch (err) {
    console.warn('[seedPlatformDefaults] Assessment catalog seed warning:', err);
  }

  let aiPlatformSeeded: SeedAiDefaultsResult | undefined;
  try {
    aiPlatformSeeded = await seedAiDefaults(tenant.id);
  } catch (err) {
    console.warn('[seedPlatformDefaults] AI platform seed warning:', err);
  }

  let occupationsSeeded: SeedOccupationsResult | undefined;
  try {
    occupationsSeeded = await seedOccupations(tenant.id);
  } catch (err) {
    console.warn('[seedPlatformDefaults] Occupations catalog seed warning:', err);
  }

  return {
    tenantSeeded: {
      tenantId: tenant.id,
      companyName: tenant.erpnextCompanyName || tenantConfig.companyName,
      backendStrategy: tenant.backendStrategy,
    },
    providersSeeded,
    providersSkipped,
    assessmentCatalogSeeded,
    aiPlatformSeeded,
    occupationsSeeded,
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
      console.log('Platform defaults seeded successfully:');
      console.log(JSON.stringify(result, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed platform defaults:', err);
      process.exit(1);
    });
}
