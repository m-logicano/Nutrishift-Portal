import { NextResponse } from 'next/server';
import {
  hasPermission,
  requirePermission,
  UnauthorizedError,
} from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { aiUsageRepository } from '@/modules/ai/infrastructure/repos/ai-usage.repo';

export async function GET(req: Request) {
  try {
    const ctx = await requirePermission('admin:ai:read');
    const { tenantId: authorizedTenantId } = await resolveAuthorizedTenantId(req.headers);
    const canManageShared = hasPermission(ctx, 'admin:ai:manage_shared_vault');

    const url = new URL(req.url);
    const queryTenantId = url.searchParams.get('tenantId')?.trim() || undefined;
    const accountId = url.searchParams.get('accountId')?.trim() || undefined;
    const profileKey = url.searchParams.get('profileKey')?.trim() || undefined;
    const fromDate = url.searchParams.get('fromDate')?.trim() || undefined;
    const toDate = url.searchParams.get('toDate')?.trim() || undefined;

    const effectiveTenantId = canManageShared ? queryTenantId : authorizedTenantId;

    const rows = await aiUsageRepository.queryUsageStats({
      tenantId: effectiveTenantId,
      accountId,
      profileKey,
      fromDate,
      toDate,
    });
    return NextResponse.json({ rows, tenantId: effectiveTenantId ?? null });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    const message = error instanceof Error ? error.message : 'Failed to load AI usage metrics.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
