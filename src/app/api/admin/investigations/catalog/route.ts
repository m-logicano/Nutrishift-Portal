import { NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { InvestigationDomainSchema } from '@/modules/investigations/domain/investigation.enums';
import { catalogAdminService } from '@/modules/investigations/application/catalog-admin.service';

/**
 * HTTP GET handler for dynamic investigations catalog lookup (categories, items, panels, aliases).
 */
export async function GET(request: Request): Promise<NextResponse> {
  const ctx = await requirePermission('clinical:investigations:read');
  const tenantId = getRequiredDefaultTenantId();
  const { searchParams } = new URL(request.url);
  const rawDomain = searchParams.get('domain');
  const parsedDomain = rawDomain ? InvestigationDomainSchema.safeParse(rawDomain) : null;
  if (parsedDomain && !parsedDomain.success) {
    return NextResponse.json({ error: 'Invalid investigation domain filter.' }, { status: 400 });
  }

  const overview = await catalogAdminService.listCatalogOverview(tenantId, {
    domain: parsedDomain?.success ? parsedDomain.data : undefined,
    search: searchParams.get('search')?.trim() || undefined,
    practitionerId: searchParams.get('practitionerId')?.trim() || ctx.userId,
  });

  return NextResponse.json(overview);
}
