import 'server-only';
import { unstable_cache } from 'next/cache';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { getClinicDefaults, type ClinicDefaults } from '@/modules/admin/clinic-settings';
import { CatalogItem, CatalogItemSchema, PractitionerOverride, PractitionerOverrideSchema } from './types';

export {
  normalizeERPNextItem,
  normalizeERPNextItemToCatalogService,
} from './infrastructure/erpnext-catalog.gateway';

const ERPItemDocSchema = z.object({
  name: z.string(),
  item_code: z.string(),
  item_name: z.string(),
  item_group: z.string(),
  description: z.string().optional().nullable(),
  standard_rate: z.number().optional().nullable(),
  custom_duration_minutes: z.number().optional().nullable(),
  custom_service_type: z.enum(['consultation', 'follow_up', 'inbody_scan', 'package_session']).optional().nullable(),
  disabled: z.number().optional().nullable(),
});

// Friendly Arabic labels for clinical services when ERPNext provides generic or English codes
const CLINICAL_SERVICE_NAMES: Record<string, string> = {
  new_visit: 'كشف عيادة جديد',
  vip_visit: 'كشف استشاري مميز (VIP)',
  '1st_revisit': 'إعادة كشف (أول مرة)',
  '2nd_revisit': 'إعادة كشف (ثاني مرة)',
  free_visit: 'كشف مجاني (استثنائي)',
  'SRV-COUNSELING': 'جلسة استشارة تغذية سريرية',
  prod_VGuLP2wWqCwfU4: 'باقة VIP للمتابعة الشاملة',
  prod_VGuLKzWMT9TVVE: 'باقة المتابعة المكثفة',
  prod_VGuLgsySQx2YWO: 'باقة الرعاية الشاملة',
  prod_VGuLgXBRxzwktA: 'باقة التغذية الأساسية',
  'SRV-NUTRI-PLAN-VIP': 'خطة تغذية علاجية VIP',
  'SRV-NUTRI-PLAN-INT': 'خطة تغذية مكثفة',
  'SRV-NUTRI-PLAN-COMP': 'خطة تغذية علاجية شاملة',
  'SRV-NUTRI-PLAN-BASIC': 'خطة تغذية أساسية',
  'SRV-NUTRITION-PLAN': 'خطة تغذية شهرية',
};

const CLINICAL_SERVICE_DURATIONS: Record<string, number> = {
  new_visit: 30,
  vip_visit: 45,
  '1st_revisit': 20,
  '2nd_revisit': 20,
  free_visit: 30,
  'SRV-COUNSELING': 45,
};

export type ServiceType = 'consultation' | 'follow_up' | 'inbody_scan' | 'package_session';

/**
 * Resolves catalog item service type, prioritizing ERPNext custom_service_type,
 * falling back to deterministic string heuristics with a dev warning on unmapped codes.
 */
export function resolveServiceType(
  itemCode: string,
  customServiceType?: string | null
): ServiceType {
  if (
    customServiceType === 'consultation' ||
    customServiceType === 'follow_up' ||
    customServiceType === 'inbody_scan' ||
    customServiceType === 'package_session'
  ) {
    return customServiceType;
  }

  const code = (itemCode || '').toLowerCase();
  if (code.includes('revisit') || code.includes('follow')) {
    return 'follow_up';
  }
  if (code.includes('inbody') || code.includes('scan')) {
    return 'inbody_scan';
  }
  if (code.includes('package') || code.startsWith('prod_') || code.startsWith('srv-nutri-plan')) {
    return 'package_session';
  }
  if (
    code === 'new_visit' ||
    code === 'vip_visit' ||
    code === 'free_visit' ||
    code.includes('counsel') ||
    code.includes('consult')
  ) {
    return 'consultation';
  }

  if (!process.env.SUPPRESS_CATALOG_WARNINGS) {
    console.warn(`[Catalog Service] Unrecognized item code "${itemCode}" defaulting to "consultation". Set custom_service_type in ERPNext.`);
  }

  return 'consultation';
}

export const getCatalogItems = unstable_cache(
  async (): Promise<CatalogItem[]> => {
    const defaults = await getClinicDefaults();
    const allowedGroups = new Set(defaults.catalogConfig.allowedItemGroups);
    const excludedGroups = new Set(defaults.catalogConfig.excludedItemGroups);
    const excludedPrefixes = defaults.catalogConfig.excludedItemCodePrefixes;

    // Exclude laboratory tests and non-clinical items at query level
    const filters = JSON.stringify([
      ['disabled', '=', 0],
      ['is_sales_item', '=', 1],
      ['item_group', '!=', 'Healthcare Services'],
    ]);

    // Query standard ERPNext Item fields (safe across all Frappe versions)
    const fields = JSON.stringify([
      'name',
      'item_code',
      'item_name',
      'item_group',
      'description',
      'standard_rate',
    ]);

    const rawItems = await erpnext.get<unknown[]>(
      `/api/resource/Item?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}&limit_page_length=100`,
      z.array(ERPItemDocSchema)
    );

    const priorityItems = [
      'new_visit',
      'vip_visit',
      '1st_revisit',
      '2nd_revisit',
      'free_visit',
      'SRV-COUNSELING',
      'prod_VGuLP2wWqCwfU4',
      'prod_VGuLKzWMT9TVVE',
      'prod_VGuLgsySQx2YWO',
      'prod_VGuLgXBRxzwktA',
    ];

    const typedDocs = rawItems as z.infer<typeof ERPItemDocSchema>[];

    // Filter to strictly clinical nutrition services using dynamic config
    const filteredDocs = typedDocs.filter(doc => {
      if (excludedGroups.has(doc.item_group)) return false;
      const code = (doc.item_code || doc.name).toLowerCase();
      if (excludedPrefixes.some(prefix => code.startsWith(prefix) || code.includes(prefix))) return false;
      // If group is not explicitly in allowed list, only allow if code is in priority list
      if (!allowedGroups.has(doc.item_group) && !priorityItems.includes(doc.item_code)) {
        return false;
      }
      return true;
    });

    const items = filteredDocs.map(doc => {
      const rate = doc.standard_rate ?? 0;

      // Resolve service_type gracefully
      const resolvedType = resolveServiceType(doc.item_code, doc.custom_service_type);

      const resolvedName = CLINICAL_SERVICE_NAMES[doc.item_code] || doc.item_name;
      const resolvedDuration = doc.custom_duration_minutes || CLINICAL_SERVICE_DURATIONS[doc.item_code] || 30;

      return CatalogItemSchema.parse({
        id: doc.name,
        item_code: doc.item_code,
        item_name: resolvedName,
        item_group: doc.item_group,
        description: doc.description || undefined,
        standard_rate_egp: rate,
        standard_rate_usd: defaults.fxRateEgpToUsd > 0 ? Math.round(rate / defaults.fxRateEgpToUsd) : 0,
        duration_minutes: resolvedDuration,
        is_active: true,
        service_type: resolvedType,
        is_subscription_package: defaults.catalogConfig.subscriptionPackageItemCodes.includes(doc.item_code),
      });
    });

    // Sort to place primary clinic consultation services first
    return items.sort((a, b) => {
      const aIdx = priorityItems.indexOf(a.item_code);
      const bIdx = priorityItems.indexOf(b.item_code);
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return 0;
    });
  },
  ['catalog-items'],
  { tags: ['catalog'], revalidate: 300 }
);

export const getPractitionerOverrides = unstable_cache(
  async (practitionerId: string): Promise<PractitionerOverride[]> => {
    if (!practitionerId) return [];

    try {
      const filters = JSON.stringify([['practitioner_id', '=', practitionerId]]);
      const fields = JSON.stringify([
        'name',
        'practitioner_id',
        'item_id',
        'custom_rate_egp',
        'custom_rate_usd',
        'custom_duration_minutes',
      ]);

      const raw = await erpnext.get<unknown[]>(
        `/api/resource/Healthcare Practitioner Item Override?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}`,
        z.array(z.any())
      );

      return (raw as Record<string, unknown>[]).map(row =>
        PractitionerOverrideSchema.parse({
          id: String(row.name),
          practitioner_id: String(row.practitioner_id),
          item_id: String(row.item_id),
          custom_rate_egp: typeof row.custom_rate_egp === 'number' ? row.custom_rate_egp : undefined,
          custom_rate_usd: typeof row.custom_rate_usd === 'number' ? row.custom_rate_usd : undefined,
          custom_duration_minutes: typeof row.custom_duration_minutes === 'number' ? row.custom_duration_minutes : undefined,
        })
      );
    } catch {
      // If the custom doctype is not yet installed in ERPNext, throw with informative message
      throw new Error(`Healthcare Practitioner Item Override table not found or inaccessible for ${practitionerId}`);
    }
  },
  ['practitioner-overrides'],
  { tags: ['catalog-overrides'], revalidate: 60 }
);

/**
 * Resolves local practitioner overrides stored in ClinicDefaults before falling through to ERPNext DocTypes.
 */
export function getLocalPractitionerOverride(
  practitionerId: string,
  itemCode: string,
  defaults: ClinicDefaults
): PractitionerOverride | undefined {
  const doctorOverrides = defaults.practitionerPricing?.[practitionerId];
  if (!doctorOverrides) return undefined;

  const entry = doctorOverrides[itemCode];
  if (!entry) return undefined;

  if (entry.rateEgp === undefined && entry.durationMinutes === undefined) {
    return undefined;
  }

  return PractitionerOverrideSchema.parse({
    id: `local-${practitionerId}-${itemCode}`,
    practitioner_id: practitionerId,
    item_id: itemCode,
    custom_rate_egp: entry.rateEgp,
    custom_duration_minutes: entry.durationMinutes,
  });
}
