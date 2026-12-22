import { NextResponse } from 'next/server';
import {
  requirePermission,
  UnauthorizedError,
} from '@/modules/auth/application/permission-engine';
import { aiProviderAdminService } from '@/modules/ai/application/ai-provider-admin.service';
import { ProviderConfigError } from '@/modules/ai/domain/ai.errors';

export async function GET(
  _req: Request,
  context: { params: Promise<{ accountId: string }> }
) {
  try {
    await requirePermission('admin:ai:manage_shared_vault');
    const { accountId } = await context.params;
    await aiProviderAdminService.getAccountOrThrow(accountId);
    const assignments = await aiProviderAdminService.listAccountAssignments(accountId);
    return NextResponse.json({ assignments });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ProviderConfigError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    const message = error instanceof Error ? error.message : 'Failed to load account assignments.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
