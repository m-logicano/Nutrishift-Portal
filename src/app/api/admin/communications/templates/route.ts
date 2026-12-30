import { NextRequest, NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import {
  TEMPLATE_DIRECTIONS,
  TEMPLATE_OWNER_MODULES,
  type TemplateDirection,
  type TemplateOwnerModule,
} from '@/config/message-templates';
import { TEMPLATE_CHANNELS, type PatientCommunicationChannel } from '@/config/resources';
import { requireStaff } from '@/lib/auth/guards';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await requireStaff();
    await requirePermission('clinical:communications:read');
    const tenantId = getRequiredDefaultTenantId();
    const { searchParams } = req.nextUrl;

    const ownerParam = searchParams.get('ownerModule');
    const dirParam = searchParams.get('direction');
    const channelParam = searchParams.get('channel');
    const isSystemParam = searchParams.get('isSystem');
    const activeOnlyParam = searchParams.get('activeOnly');
    const search = searchParams.get('search') ?? undefined;

    const templates = await messageTemplateService.listTemplates(tenantId, {
      activeOnly: activeOnlyParam === 'true' || activeOnlyParam === '1',
      ownerModule:
        ownerParam && (TEMPLATE_OWNER_MODULES as readonly string[]).includes(ownerParam)
          ? (ownerParam as TemplateOwnerModule)
          : undefined,
      direction:
        dirParam && (TEMPLATE_DIRECTIONS as readonly string[]).includes(dirParam)
          ? (dirParam as TemplateDirection)
          : undefined,
      channel:
        channelParam && (TEMPLATE_CHANNELS as readonly string[]).includes(channelParam)
          ? (channelParam as PatientCommunicationChannel)
          : undefined,
      isSystem:
        isSystemParam === 'true' ? true : isSystemParam === 'false' ? false : undefined,
      search,
    });

    return NextResponse.json({ ok: true, templates });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load message templates';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
