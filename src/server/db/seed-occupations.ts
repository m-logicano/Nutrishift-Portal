import fs from 'node:fs';
import path from 'node:path';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { DEFAULT_OCCUPATIONS_SEED } from '@/config/occupations.seed';
import { occupationRepository } from '@/modules/occupations/infrastructure/occupation.repo';
import { getMariaDbPool } from '@/server/db/pool';

export interface SeedOccupationsResult {
  readonly tenantId: string;
  readonly inserted: number;
  readonly skipped: number;
  readonly totalSeedDefinitions: number;
}

const MIGRATION_FILES = [
  '056-create-occupations-catalog.sql',
  '063-add-occupation-prefixes-and-form-messages.sql',
] as const;

async function ensureMigrationApplied(): Promise<void> {
  const pool = getMariaDbPool();
  if (!pool) {
    throw new Error('[seedOccupations] MariaDB pool unavailable. Check DATABASE_URL.');
  }

  for (const migrationFile of MIGRATION_FILES) {
    const fullPath = path.join(process.cwd(), 'src/server/db/migrations', migrationFile);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`[seedOccupations] Missing migration file: ${fullPath}`);
    }

    const sql = fs.readFileSync(fullPath, 'utf8');
    const statements = sql
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n')
      .split(/;\s*(?:\r?\n|$)/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const statement of statements) {
      await pool.query(statement);
    }
  }
}

/**
 * Idempotently seeds the 40 default bilingual occupations for a tenant using INSERT IGNORE.
 */
export async function seedOccupations(tenantId?: string): Promise<SeedOccupationsResult> {
  const resolvedTenantId = tenantId?.trim() || getRequiredDefaultTenantId();
  await ensureMigrationApplied();

  const { inserted, skipped } = await occupationRepository.seedDefaults(
    resolvedTenantId,
    DEFAULT_OCCUPATIONS_SEED
  );

  return {
    tenantId: resolvedTenantId,
    inserted,
    skipped,
    totalSeedDefinitions: DEFAULT_OCCUPATIONS_SEED.length,
  };
}

// CLI runner
if (
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].includes('seed-occupations')
) {
  seedOccupations()
    .then((result) => {
      console.log('Occupations catalog seeded successfully:');
      console.log(JSON.stringify(result, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed occupations catalog:', err);
      process.exit(1);
    });
}
