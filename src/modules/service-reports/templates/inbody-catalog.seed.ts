import { z } from 'zod';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { ERPNEXT_CONFIG } from '@/config/erpnext';
import { erpnext } from '@/lib/erpnext/client';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';
import {
  CatalogServiceSchema,
  type CatalogService,
} from '@/modules/catalog/domain/catalog.types';
import { syncServiceToERPNextItem } from '@/modules/catalog/infrastructure/erpnext-catalog.gateway';

const AnyRecordSchema = z.record(z.string(), z.unknown());

export interface InBodyCatalogSeedDeps {
  readonly syncService?: typeof syncServiceToERPNextItem;
  readonly getCompanyProfile?: () => ReturnType<typeof companyAccountingGateway.getActiveCompanyProfile>;
  readonly getErpNextItem?: (itemCode: string) => Promise<Record<string, unknown>>;
  readonly putErpNextItem?: (itemCode: string, data: Record<string, unknown>) => Promise<unknown>;
}

export interface SeedInBodyCatalogResult {
  readonly service: CatalogService;
  readonly companyName: string;
  readonly incomeAccount: string;
  readonly accountVerified: boolean;
}

function buildCatalogServiceEntry(params: {
  readonly code: string;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly priceEgp: number;
}): CatalogService {
  return CatalogServiceSchema.parse({
    id: params.code,
    item_code: params.code,
    item_name: params.nameEn,
    item_group: 'Services',
    description: params.nameAr,
    service_type: 'inbody_scan',
    standard_rate_egp: params.priceEgp,
    standard_rate_usd: 0,
    duration_minutes: 15,
    is_active: true,
    requires_practitioner: false,
    is_billable: true,
  });
}

/**
 * Returns the canonical CatalogService definition for SRV-INBODY-BASIC.
 */
export function buildInBodyCatalogServiceDefinition(): CatalogService {
  return buildCatalogServiceEntry({
    code: DIAGNOSTICS_CONFIG.inbody.defaultServiceCode,
    nameEn: DIAGNOSTICS_CONFIG.inbody.defaultServiceNameEn,
    nameAr: DIAGNOSTICS_CONFIG.inbody.defaultServiceNameAr,
    priceEgp: DIAGNOSTICS_CONFIG.inbody.defaultStandalonePriceEgp,
  });
}

/**
 * Returns canonical CatalogService definitions for all built-in body composition analyzers
 * (InBody H30, InBody H40, and Omron BF511).
 */
export function buildAllBodyCompositionCatalogServiceDefinitions(): readonly CatalogService[] {
  return [
    buildInBodyCatalogServiceDefinition(),
    buildCatalogServiceEntry({
      code: DIAGNOSTICS_CONFIG.inbody.h40.serviceCode,
      nameEn: DIAGNOSTICS_CONFIG.inbody.h40.nameEn,
      nameAr: DIAGNOSTICS_CONFIG.inbody.h40.nameAr,
      priceEgp: DIAGNOSTICS_CONFIG.inbody.h40.defaultStandalonePriceEgp,
    }),
    buildCatalogServiceEntry({
      code: DIAGNOSTICS_CONFIG.inbody.omronBf511.serviceCode,
      nameEn: DIAGNOSTICS_CONFIG.inbody.omronBf511.nameEn,
      nameAr: DIAGNOSTICS_CONFIG.inbody.omronBf511.nameAr,
      priceEgp: DIAGNOSTICS_CONFIG.inbody.omronBf511.defaultStandalonePriceEgp,
    }),
  ];
}

function hasExpectedIncomeAccount(
  itemDoc: Record<string, unknown>,
  companyName: string,
  expectedAccount: string
): boolean {
  const defaults = Array.isArray(itemDoc.item_defaults) ? itemDoc.item_defaults : [];
  return defaults.some((row) => {
    if (typeof row !== 'object' || row === null) {
      return false;
    }
    const entry = row as Record<string, unknown>;
    return entry.company === companyName && entry.income_account === expectedAccount;
  });
}

async function seedSingleInBodyCatalogService(
  service: CatalogService,
  deps: InBodyCatalogSeedDeps = {}
): Promise<SeedInBodyCatalogResult> {
  const syncService = deps.syncService ?? syncServiceToERPNextItem;
  const getCompanyProfile =
    deps.getCompanyProfile ?? (() => companyAccountingGateway.getActiveCompanyProfile());
  const getItem =
    deps.getErpNextItem ??
    ((code: string) => erpnext.get(`/api/resource/Item/${encodeURIComponent(code)}`, AnyRecordSchema));
  const putItem =
    deps.putErpNextItem ??
    ((code: string, data: Record<string, unknown>) =>
      erpnext.put(`/api/resource/Item/${encodeURIComponent(code)}`, AnyRecordSchema, data));

  const profile = await getCompanyProfile();
  const resolvedAccount = companyAccountingGateway.resolveIncomeAccount(service.item_code, profile);
  const expectedInbodyPrefix = ERPNEXT_CONFIG.accounts.inbody(profile.abbr);

  if (resolvedAccount !== expectedInbodyPrefix) {
    throw new Error(
      `Account resolution mismatch for "${service.item_code}": expected "${expectedInbodyPrefix}", got "${resolvedAccount}".`
    );
  }

  await syncService(service);
  const itemDoc = await getItem(service.item_code);
  const alreadyLinked = hasExpectedIncomeAccount(itemDoc, profile.companyName, resolvedAccount);

  if (!alreadyLinked) {
    await putItem(service.item_code, {
      item_defaults: [
        {
          company: profile.companyName,
          income_account: resolvedAccount,
          default_price_list: 'Standard Selling',
        },
      ],
    });
  }

  return {
    service,
    companyName: profile.companyName,
    incomeAccount: resolvedAccount,
    accountVerified: true,
  };
}

/**
 * Ensures SRV-INBODY-BASIC exists in ERPNext Item and is mapped to account
 * 4130 - InBody Body Composition Analysis Fees for the active clinic company.
 */
export async function verifyAndSeedInBodyCatalogService(
  deps: InBodyCatalogSeedDeps = {}
): Promise<SeedInBodyCatalogResult> {
  return seedSingleInBodyCatalogService(buildInBodyCatalogServiceDefinition(), deps);
}

/**
 * Seeds all body composition analyzer services (H30, H40, Omron BF511) in ERPNext Item
 * and verifies each maps to 4130 - InBody Body Composition Analysis Fees.
 */
export async function verifyAndSeedAllBodyCompositionCatalogServices(
  deps: InBodyCatalogSeedDeps = {}
): Promise<SeedInBodyCatalogResult[]> {
  const definitions = buildAllBodyCompositionCatalogServiceDefinitions();
  const results: SeedInBodyCatalogResult[] = [];
  for (const service of definitions) {
    results.push(await seedSingleInBodyCatalogService(service, deps));
  }
  return results;
}

if (
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].includes('inbody-catalog.seed')
) {
  verifyAndSeedAllBodyCompositionCatalogServices()
    .then((results) => {
      console.log('Body composition catalog services seeded successfully:');
      console.log(
        JSON.stringify(
          results.map((r) => ({
            itemCode: r.service.item_code,
            company: r.companyName,
            incomeAccount: r.incomeAccount,
            accountVerified: r.accountVerified,
          })),
          null,
          2
        )
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed body composition catalog services:', err);
      process.exit(1);
    });
}
