import { NextRequest, NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import { checkRateLimit } from '@/lib/redis/rate-limit';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import {
  MissingTemplateVariablesError,
  TemplateNotFoundError,
} from '@/modules/communications/domain/templates/message-template.types';

export const dynamic = 'force-dynamic';

function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * Public/Portal GET Route Handler strictly scoped to `inbound_patient_to_clinic` templates.
 * Enforces Redis IP rate limiting, variable length caps, and rejects any outbound/system key with 403.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const ip = extractClientIp(req);
    const rate = await checkRateLimit(
      `portal:tpl:${ip}`,
      MESSAGE_TEMPLATES_CONFIG.validation.portalRenderRateLimitPerMinute,
      MESSAGE_TEMPLATES_CONFIG.validation.portalRenderWindowSeconds
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many requests' },
        { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
      );
    }

    const { searchParams } = req.nextUrl;
    const key = searchParams.get('key')?.trim() || '';
    const locale = searchParams.get('locale')?.trim() === 'en' ? 'en' : 'ar';
    const varsRaw = searchParams.get('vars')?.trim();

    if (!key) {
      return NextResponse.json({ ok: false, error: 'Missing key parameter' }, { status: 400 });
    }

    const variables: Record<string, string> = {};
    if (varsRaw) {
      const parsed: unknown = JSON.parse(varsRaw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
            const str = String(v);
            if (str.length > MESSAGE_TEMPLATES_CONFIG.validation.portalRenderMaxVarLength) {
              return NextResponse.json(
                { ok: false, error: `Variable "${k}" exceeds max allowed length` },
                { status: 400 }
              );
            }
            variables[k] = str;
          }
        }
      }
    }

    const tenantId = getRequiredDefaultTenantId();
    const existing = await messageTemplateService.findByIdOrSlug(tenantId, key);
    if (!existing) {
      return NextResponse.json({ ok: false, error: 'Template not found' }, { status: 404 });
    }
    if (existing.direction !== 'inbound_patient_to_clinic') {
      return NextResponse.json(
        { ok: false, error: 'Forbidden template direction' },
        { status: 403 }
      );
    }

    const rendered = await messageTemplateService.renderByIdOrSlug({
      tenantId,
      idOrSlug: key,
      channel: 'whatsapp',
      locale,
      variables,
      requiredDirection: 'inbound_patient_to_clinic',
    });

    return NextResponse.json({
      ok: true,
      text: rendered.plainTextBody,
      templateKey: rendered.sourceTemplateKey,
      version: rendered.sourceTemplateVersion,
    });
  } catch (err) {
    if (err instanceof TemplateNotFoundError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 404 });
    }
    if (err instanceof MissingTemplateVariablesError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to render template' },
      { status: 400 }
    );
  }
}
