import { NextRequest, NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { RESOURCE_PROVIDER_KEYS, type ResourceProviderKey } from '@/config/resources';
import { requireStaff } from '@/lib/auth/guards';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { resourceCatalogService } from '@/modules/resources/application/resource-catalog.service';
import { resourceCategoryRepo } from '@/modules/resources/infrastructure/repos/resource-category.repo';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireStaff();
    await requirePermission('catalog:resources:read');
    ensureResourceProvidersBootstrapped();

    const tenantId = getRequiredDefaultTenantId();
    const { searchParams } = new URL(request.url);
    const rawProvider = searchParams.get('providerKey')?.trim() || undefined;
    const providerKey =
      rawProvider && (RESOURCE_PROVIDER_KEYS as readonly string[]).includes(rawProvider)
        ? (rawProvider as ResourceProviderKey)
        : undefined;
    const categorySlug = searchParams.get('category')?.trim() || undefined;
    const tag = searchParams.get('tag')?.trim() || undefined;
    const search = searchParams.get('search')?.trim() || undefined;
    const includeInactive = searchParams.get('includeInactive') === 'true';

    const [items, categories] = await Promise.all([
      resourceCatalogService.listUnifiedCatalog({
        tenantId,
        providerKey,
        categorySlug,
        tag,
        search,
        activeOnly: !includeInactive,
      }),
      resourceCategoryRepo.list(tenantId, { activeOnly: !includeInactive }),
    ]);

    return NextResponse.json({ items, categories });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err) {
      throw err;
    }
    const message = err instanceof Error ? err.message : 'Failed to load resource catalog';
    const status = message.toLowerCase().includes('forbidden') ? 403 : 500;
    console.error('[GET /api/admin/resources/catalog] Error:', err);
    return NextResponse.json({ error: message }, { status });
  }
}
