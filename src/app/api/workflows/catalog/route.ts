import { NextRequest, NextResponse } from 'next/server';
import { buildWorkflowCatalogForTenant } from '@/lib/workflows/workflow-catalog';
import { requirePermission, UnauthorizedError } from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission('admin:settings:general');
    const { tenantId } = await resolveAuthorizedTenantId(request.headers);
    const catalog = await buildWorkflowCatalogForTenant(tenantId);
    return NextResponse.json(catalog);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
