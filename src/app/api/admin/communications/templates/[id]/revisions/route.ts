import { NextRequest, NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requireStaff } from '@/lib/auth/guards';
import { ensureTemplateUsageProvidersBootstrapped } from '@/lib/bootstrap/register-template-usage-providers';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { messageTemplateAdminService } from '@/modules/communications/application/templates/message-template-admin.service';
import { TemplateNotFoundError } from '@/modules/communications/domain/templates/message-template.types';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    ensureTemplateUsageProvidersBootstrapped();
    await requireStaff();
    await requirePermission('clinical:communications:read');
    const tenantId = getRequiredDefaultTenantId();
    const { id } = await context.params;

    const [revisions, usage] = await Promise.all([
      messageTemplateAdminService.listRevisions(tenantId, id),
      messageTemplateAdminService.getUsageSummary(tenantId, id),
    ]);

    return NextResponse.json({ ok: true, revisions, usage });
  } catch (err) {
    if (err instanceof TemplateNotFoundError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 404 });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to load revisions' },
      { status: 500 }
    );
  }
}
