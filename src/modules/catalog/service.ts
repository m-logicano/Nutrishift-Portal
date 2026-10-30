import 'server-only';
import { unstable_cache } from 'next/cache';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { CatalogItem, CatalogItemSchema, PractitionerOverride, PractitionerOverrideSchema } from './types';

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

export const getCatalogItems = unstable_cache(
  async (): Promise<CatalogItem[]> => {
    const filters = JSON.stringify([
      ['disabled', '=', 0],
      ['is_sales_item', '=', 1],
    ]);

    const fields = JSON.stringify([
      'name',
      'item_code',
      'item_name',
      'item_group',
      'description',
      'standard_rate',
      'custom_duration_minutes',
      'custom_service_type',
    ]);

    // Throws on HTTP error or schema failure (no silent catch)
    const rawItems = await erpnext.get<unknown[]>(
      `/api/resource/Item?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}&limit_page_length=50`,
      z.array(ERPItemDocSchema)
    );

    return (rawItems as z.infer<typeof ERPItemDocSchema>[]).map(doc => {
      const rate = doc.standard_rate ?? 0;
      return CatalogItemSchema.parse({
        id: doc.name,
        item_code: doc.item_code,
        item_name: doc.item_name,
        item_group: doc.item_group,
        description: doc.description || undefined,
        standard_rate_egp: rate,
        // Approximate standard rate USD if needed or equivalent
        standard_rate_usd: Math.round(rate / 50) || 10,
        duration_minutes: doc.custom_duration_minutes || 30,
        is_active: true,
        service_type: doc.custom_service_type || 'consultation',
      });
    });
  },
  ['catalog-items'],
  { tags: ['catalog'], revalidate: 3600 }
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
  { tags: ['catalog-overrides'], revalidate: 1800 }
);
