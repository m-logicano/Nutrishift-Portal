'use server';

import { getCatalogItems } from '@/modules/catalog/service';
import type { CatalogItem } from '@/modules/catalog/types';

/**
 * Server Action: Fetch all active catalog items (service types + prices)
 * Used by the Reception Booking Form to populate the service selector.
 */
export async function getCatalogItemsAction(): Promise<
  { success: true; items: CatalogItem[] } | { success: false; error: string; items: CatalogItem[] }
> {
  try {
    const items = await getCatalogItems();
    return { success: true, items };
  } catch (err: unknown) {
    console.error('[getCatalogItemsAction] Error:', err);
    return {
      success: false,
      items: [],
      error: err instanceof Error ? err.message : 'فشل تحميل قائمة الخدمات.',
    };
  }
}
