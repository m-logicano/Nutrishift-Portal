import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import { TEMPLATE_CHANNELS } from '@/config/resources';
import { requireStaff } from '@/lib/auth/guards';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import {
  MissingTemplateVariablesError,
  TemplateNotFoundError,
  UpsertMessageTemplateInputSchema,
} from '@/modules/communications/domain/templates/message-template.types';

export const dynamic = 'force-dynamic';

const PreviewPostSchema = z.object({
  draft: UpsertMessageTemplateInputSchema.extend({
    isSystem: z.boolean().optional(),
    version: z.number().int().min(0).optional(),
  }),
  channel: z.enum(TEMPLATE_CHANNELS),
  locale: z.enum(MESSAGE_TEMPLATES_CONFIG.supportedLocales).default('ar'),
  variables: z.record(z.string(), z.unknown()).default({}),
});

/**
 * GET: Renders a persisted template by `keyOrId`, `channel`, `locale`, and JSON `vars` query param.
 * Used by staff modals (e.g., ReceiptPrintModal, AssessmentLinkActions) without Server Action revalidation loops.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await requireStaff();
    await requirePermission('clinical:communications:read');
    const tenantId = getRequiredDefaultTenantId();
    const { searchParams } = req.nextUrl;

    const keyOrId = searchParams.get('keyOrId')?.trim() || '';
    const channelRaw = searchParams.get('channel')?.trim() || 'whatsapp';
    const localeRaw = searchParams.get('locale')?.trim() || 'ar';
    const varsRaw = searchParams.get('vars')?.trim();

    if (!keyOrId) {
      return NextResponse.json({ ok: false, error: 'Missing keyOrId parameter' }, { status: 400 });
    }
    if (!(TEMPLATE_CHANNELS as readonly string[]).includes(channelRaw)) {
      return NextResponse.json({ ok: false, error: 'Invalid channel parameter' }, { status: 400 });
    }

    let variables: Record<string, unknown> = {};
    if (varsRaw) {
      const parsed: unknown = JSON.parse(varsRaw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        variables = parsed as Record<string, unknown>;
      }
    }

    const rendered = await messageTemplateService.renderByIdOrSlug({
      tenantId,
      idOrSlug: keyOrId,
      channel: channelRaw as (typeof TEMPLATE_CHANNELS)[number],
      locale: localeRaw === 'en' ? 'en' : 'ar',
      variables,
    });

    return NextResponse.json({ ok: true, rendered });
  } catch (err) {
    if (err instanceof TemplateNotFoundError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 404 });
    }
    if (err instanceof MissingTemplateVariablesError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Render failed' },
      { status: 500 }
    );
  }
}

/**
 * POST: Live preview of an unsaved Template Studio draft (never mutates DB or cache).
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await requireStaff();
    await requirePermission('clinical:communications:read');
    const body: unknown = await req.json();
    const parsed = PreviewPostSchema.parse(body);
    const rendered = messageTemplateService.previewDraft(parsed);
    return NextResponse.json({ ok: true, rendered });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Preview failed' },
      { status: 400 }
    );
  }
}
