import { getCatalogServicesFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { getCatalogItems } from '@/modules/catalog/service';

/**
 * Loads a code-to-localized-name lookup map from Redis catalog cache,
 * falling back to direct ERPNext catalog read only when cache is cold.
 */
export async function loadCatalogNameMap(): Promise<ReadonlyMap<string, string>> {
  const byCode = new Map<string, string>();
  try {
    const cachedServices = await getCatalogServicesFromCache();
    const services: ReadonlyArray<{ id: string; item_code: string; item_name: string }> =
      cachedServices.length > 0 ? cachedServices : await getCatalogItems();
    for (const svc of services) {
      if (svc.id) byCode.set(svc.id, svc.item_name);
      if (svc.item_code) byCode.set(svc.item_code, svc.item_name);
    }
  } catch (err) {
    console.warn(
      '[catalog-name-map] Catalog name lookup skipped:',
      err instanceof Error ? err.message : String(err)
    );
  }
  return byCode;
}
