import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { CatalogError } from '@/lib/errors';
import type { CatalogService, CompositePackage } from '../domain/catalog.types';
import { CatalogServiceSchema } from '../domain/catalog.types';

const ERPItemDocSchema = z.object({
  name: z.string(),
  item_code: z.string(),
  item_name: z.string(),
  item_group: z.string(),
  description: z.string().optional().nullable(),
  standard_rate: z.number().optional().nullable(),
  custom_duration_minutes: z.number().optional().nullable(),
  custom_service_type: z.string().optional().nullable(),
  disabled: z.number().optional().nullable(),
});

export type ERPItemDoc = z.infer<typeof ERPItemDocSchema>;

/**
 * Normalizes an ERPNext Item doc into a domain CatalogService.
 */
export function normalizeERPNextItemToCatalogService(
  doc: ERPItemDoc,
  fxRateEgpToUsd: number = 50
): CatalogService {
  const rate = doc.standard_rate ?? 0;
  const duration = doc.custom_duration_minutes ?? 30;

  let serviceType: CatalogService['service_type'] = 'consultation';
  const customType = (doc.custom_service_type || '').toLowerCase();
  if (
    customType === 'consultation' ||
    customType === 'follow_up' ||
    customType === 'inbody_scan' ||
    customType === 'package_session' ||
    customType === 'auxiliary'
  ) {
    serviceType = customType;
  } else {
    const code = (doc.item_code || doc.name).toLowerCase();
    if (code.includes('revisit') || code.includes('follow')) serviceType = 'follow_up';
    else if (code.includes('inbody') || code.includes('scan')) serviceType = 'inbody_scan';
    else if (code.includes('meal') || code.includes('plan') || duration === 0) serviceType = 'auxiliary';
    else if (code.includes('package') || code.startsWith('pkg-')) serviceType = 'package_session';
  }

  return CatalogServiceSchema.parse({
    id: doc.name,
    item_code: doc.item_code,
    item_name: doc.item_name,
    item_group: doc.item_group,
    description: doc.description || undefined,
    service_type: serviceType,
    standard_rate_egp: rate,
    standard_rate_usd: fxRateEgpToUsd > 0 ? Math.round(rate / fxRateEgpToUsd) : 0,
    duration_minutes: duration,
    is_active: doc.disabled !== 1,
    requires_practitioner: serviceType === 'consultation' || serviceType === 'follow_up',
    is_billable: true,
  });
}

export const normalizeERPNextItem = normalizeERPNextItemToCatalogService;

const AnyDocSchema = z.record(z.string(), z.unknown());

/**
 * Synchronizes a catalog service update or creation with ERPNext Item DocType.
 */
export async function syncServiceToERPNextItem(service: CatalogService): Promise<void> {
  const payload = {
    item_name: service.item_name,
    standard_rate: service.standard_rate_egp,
    custom_duration_minutes: service.duration_minutes,
    custom_service_type: service.service_type,
    disabled: service.is_active ? 0 : 1,
  };

  try {
    // Attempt update first
    await erpnext.put(
      `/api/resource/Item/${encodeURIComponent(service.item_code)}`,
      AnyDocSchema,
      payload
    );
  } catch {
    try {
      // If not existing, create new Item
      await erpnext.post(
        '/api/resource/Item',
        AnyDocSchema,
        {
          item_code: service.item_code,
          item_group: service.item_group || 'Services',
          is_sales_item: 1,
          is_stock_item: 0,
          ...payload,
        }
      );
    } catch (createErr: unknown) {
      const msg = createErr instanceof Error ? createErr.message : String(createErr);
      throw new CatalogError(service.item_code, `Failed to sync item with ERPNext: ${msg}`);
    }
  }
}

/**
 * Ensures an active sales Item exists in ERPNext for a composite package.
 */
export async function syncPackageToERPNextItem(pkg: CompositePackage): Promise<void> {
  const payload = {
    item_name: pkg.package_name,
    standard_rate: pkg.package_rate_egp,
    description: pkg.description || undefined,
    disabled: pkg.is_active ? 0 : 1,
  };

  try {
    await erpnext.put(
      `/api/resource/Item/${encodeURIComponent(pkg.id)}`,
      AnyDocSchema,
      payload
    );
  } catch {
    try {
      await erpnext.post(
        '/api/resource/Item',
        AnyDocSchema,
        {
          item_code: pkg.id,
          item_group: 'Nutrition Services',
          is_sales_item: 1,
          is_stock_item: 0,
          custom_service_type: 'package_session',
          ...payload,
        }
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[Catalog Gateway] Notice syncing package item '${pkg.id}' to ERPNext:`, msg);
    }
  }
}

/**
 * Fetches ERPNext items mapped to CatalogService domain models.
 */
export async function fetchERPNextItemsForCatalog(): Promise<CatalogService[]> {
  const filters = JSON.stringify([['disabled', '=', 0], ['is_sales_item', '=', 1]]);
  const fields = JSON.stringify([
    'name',
    'item_code',
    'item_name',
    'item_group',
    'description',
    'standard_rate',
    'custom_duration_minutes',
    'custom_service_type',
    'disabled',
  ]);

  try {
    const rawItems = await erpnext.get<unknown[]>(
      `/api/resource/Item?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}&limit_page_length=100`,
      z.array(ERPItemDocSchema)
    );

    return (rawItems as ERPItemDoc[]).map((doc) => normalizeERPNextItemToCatalogService(doc));
  } catch (err) {
    console.error('[Catalog Gateway] Error fetching ERPNext items:', err);
    return [];
  }
}
