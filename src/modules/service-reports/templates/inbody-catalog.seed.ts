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

/**
 * Returns the canonical CatalogService definition for SRV-INBODY-BASIC.
 */
export function buildInBodyCatalogServiceDefinition(): CatalogService {
  return CatalogServiceSchema.parse({
    id: DIAGNOSTICS_CONFIG.inbody.defaultServiceCode,
    item_code: DIAGNOSTICS_CONFIG.inbody.defaultServiceCode,
    item_name: DIAGNOSTICS_CONFIG.inbody.defaultServiceNameEn,
    item_group: 'Services',
    description: DIAGNOSTICS_CONFIG.inbody.defaultServiceNameAr,
    service_type: 'inbody_scan',
    standard_rate_egp: DIAGNOSTICS_CONFIG.inbody.defaultStandalonePriceEgp,
    standard_rate_usd: 0,
    duration_minutes: 15,
    is_active: true,
    requires_practitioner: false,
    is_billable: true,
  });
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

/**
 * Ensures SRV-INBODY-BASIC exists in ERPNext Item and is mapped to account
 * 4130 - InBody Body Composition Analysis Fees for the active clinic company.
 */
export async function verifyAndSeedInBodyCatalogService(
  deps: InBodyCatalogSeedDeps = {}
): Promise<SeedInBodyCatalogResult> {
  const service = buildInBodyCatalogServiceDefinition();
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
