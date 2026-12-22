import { NextResponse } from 'next/server';
import {
  hasPermission,
  requirePermission,
  UnauthorizedError,
} from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { aiProviderAdminService } from '@/modules/ai/application/ai-provider-admin.service';
import { ProviderConfigError } from '@/modules/ai/domain/ai.errors';

export async function GET(
  req: Request,
  context: { params: Promise<{ accountId: string }> }
) {
  try {
    const ctx = await requirePermission('admin:ai:manage_accounts');
    const { tenantId: authorizedTenantId } = await resolveAuthorizedTenantId(req.headers);
    const canManageShared = hasPermission(ctx, 'admin:ai:manage_shared_vault');
    const { accountId } = await context.params;

    const account = await aiProviderAdminService.getAccountOrThrow(accountId);
    if (
      !canManageShared &&
      (account.ownershipScope === 'tenant' || account.ownershipScope === 'user_byok') &&
      account.ownerTenantId !== authorizedTenantId
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const url = new URL(req.url);
    const requestedTenant = url.searchParams.get('tenantId')?.trim();
    const effectiveTenant = canManageShared && requestedTenant ? requestedTenant : authorizedTenantId;

    const userAccess = await aiProviderAdminService.listUserAccountAccess(accountId, effectiveTenant);
    return NextResponse.json({ userAccess, tenantId: effectiveTenant });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ProviderConfigError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    const message = error instanceof Error ? error.message : 'Failed to load user access records.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
