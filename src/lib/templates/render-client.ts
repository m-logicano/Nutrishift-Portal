import { MESSAGE_TEMPLATES_CONFIG, type SystemTemplateKey } from '@/config/message-templates';
import { interpolateTemplateString } from '@/lib/templates/interpolate';

export interface SerializedPortalTemplateEntry {
  readonly bodyAr: string;
  readonly bodyEn: string;
  readonly version: number;
}

export type SerializedPortalTemplatesMap = Partial<
  Record<SystemTemplateKey, SerializedPortalTemplateEntry>
>;

/**
 * Synchronously interpolates an SSR-loaded `inbound_patient_to_clinic` template in the client
 * without any network round-trip.
 */
export function renderPortalInboundTemplate(
  templates: SerializedPortalTemplatesMap | undefined,
  key: SystemTemplateKey,
  locale: 'ar' | 'en',
  variables: Readonly<Record<string, unknown>> = {}
): string | null {
  const entry = templates?.[key];
  if (!entry) return null;
  const raw = locale === 'en' ? entry.bodyEn : entry.bodyAr;
  return interpolateTemplateString(raw, variables).trim();
}

export interface ClientTemplateRenderParams {
  readonly keyOrId: string;
  readonly channel?: 'whatsapp' | 'email' | 'sms' | 'telegram' | 'in_app';
  readonly locale?: 'ar' | 'en';
  readonly variables: Readonly<Record<string, string>>;
}

/**
 * Fetches a rendered template string from the authenticated admin template render endpoint.
 * Used by client modals (e.g., `ReceiptPrintModal`) when opening `wa.me` links without
 * hardcoding copy in React components or triggering Server Action revalidation loops.
 */
export async function fetchRenderedTemplateForAdmin(
  params: ClientTemplateRenderParams
): Promise<string | null> {
  const qs = new URLSearchParams({
    keyOrId: params.keyOrId,
    channel: params.channel ?? 'whatsapp',
    locale: params.locale ?? 'ar',
    vars: JSON.stringify(params.variables),
  });
  const res = await fetch(`${MESSAGE_TEMPLATES_CONFIG.api.render}?${qs.toString()}`);
  if (!res.ok) return null;
  const data = (await res.json()) as { ok?: boolean; rendered?: { plainTextBody?: string } };
  return data.ok && data.rendered?.plainTextBody ? data.rendered.plainTextBody : null;
}

/**
 * Fetches a rendered `inbound_patient_to_clinic` template from the rate-limited portal endpoint.
 */
export async function fetchRenderedPortalTemplate(params: {
  readonly key: string;
  readonly locale?: 'ar' | 'en';
  readonly variables: Readonly<Record<string, string>>;
}): Promise<string | null> {
  const qs = new URLSearchParams({
    key: params.key,
    locale: params.locale ?? 'ar',
    vars: JSON.stringify(params.variables),
  });
  const res = await fetch(`${MESSAGE_TEMPLATES_CONFIG.api.portalRender}?${qs.toString()}`);
  if (!res.ok) return null;
  const data = (await res.json()) as { ok?: boolean; text?: string };
  return data.ok && typeof data.text === 'string' ? data.text : null;
}

/**
 * Pure client-side helper to interpolate a template body string when already loaded via SSR props.
 */
export function interpolateAssessmentPreviewMessage(input: {
  readonly templateBody?: string | null;
  readonly patientName: string;
  readonly assessmentUrl: string;
  readonly salutation?: string | null;
  readonly formTitle?: string | null;
  readonly locale?: 'ar' | 'en';
}): string {
  const locale = input.locale === 'en' ? 'en' : 'ar';
  const greetingName =
    input.salutation?.trim() ||
    (input.patientName.trim()
      ? locale === 'en'
        ? `Mr. ${input.patientName.trim()}`
        : `أستاذ ${input.patientName.trim()}`
      : locale === 'en'
        ? 'there'
        : 'حضرتك');
  const safeFormTitle =
    input.formTitle?.trim() ||
    (locale === 'en' ? 'Clinical Assessment Form' : 'استمارة التقييم');
  const safeUrl = input.assessmentUrl.trim();

  const custom = input.templateBody?.trim();
  if (custom) {
    const rendered = interpolateTemplateString(custom, {
      salutation: greetingName,
      patientName: input.patientName.trim() || greetingName,
      formTitle: safeFormTitle,
      assessmentUrl: safeUrl,
    }).trim();
    if (safeUrl && !rendered.includes(safeUrl)) {
      return `${rendered}\n${safeUrl}`;
    }
    return rendered;
  }

  return locale === 'en'
    ? `Hello ${greetingName},\n${safeFormTitle}:\n${safeUrl}`
    : `أهلاً يا ${greetingName}،\n${safeFormTitle}:\n${safeUrl}`;
}
