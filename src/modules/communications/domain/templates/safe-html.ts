import type { TemplateLocale } from './message-template.types';

const HTML_ESCAPE_MAP: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const ALLOWED_EMAIL_TAGS = new Set([
  'div',
  'p',
  'br',
  'hr',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'span',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
]);

const SAFE_URL_REGEX = /^https?:\/\/[^\s"'<>]+$/i;

/**
 * Escapes HTML special characters in user-supplied or interpolated variable values.
 */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Strips all HTML tags and collapses excessive blank lines for plain-text channels (SMS/WhatsApp/In-App).
 */
export function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Zero-dependency allowlist HTML sanitizer for optional rich-HTML email overrides.
 * Strips `<script>`, `<iframe>`, `<style>`, inline event handlers (`on*`), and unsafe URLs.
 */
export function sanitizeEmailHtmlFragment(rawHtml: string): string {
  let cleaned = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9]+)(\s[^>]*)?>/g, (full, rawTag: string, rawAttrs?: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_EMAIL_TAGS.has(tag)) {
      return '';
    }
    if (full.startsWith('</')) {
      return `</${tag}>`;
    }
    if (!rawAttrs) {
      return tag === 'br' || tag === 'hr' ? `<${tag} />` : `<${tag}>`;
    }

    const safeAttrs: string[] = [];
    const hrefMatch = rawAttrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (tag === 'a' && hrefMatch) {
      const candidate = (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '').trim();
      if (SAFE_URL_REGEX.test(candidate)) {
        safeAttrs.push(`href="${escapeHtml(candidate)}"`);
        safeAttrs.push('target="_blank"');
        safeAttrs.push('rel="noopener noreferrer"');
      }
    }

    const styleMatch = rawAttrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (styleMatch) {
      const styleVal = (styleMatch[1] ?? styleMatch[2] ?? '').trim();
      if (!/expression\s*\(|javascript:|url\s*\(/i.test(styleVal)) {
        safeAttrs.push(`style="${escapeHtml(styleVal)}"`);
      }
    }

    const dirMatch = rawAttrs.match(/\bdir\s*=\s*(?:"(rtl|ltr|auto)"|'(rtl|ltr|auto)')/i);
    if (dirMatch) {
      safeAttrs.push(`dir="${(dirMatch[1] ?? dirMatch[2]).toLowerCase()}"`);
    }

    const attrStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(' ')}` : '';
    return tag === 'br' || tag === 'hr' ? `<${tag}${attrStr} />` : `<${tag}${attrStr}>`;
  });

  return cleaned.trim();
}

/**
 * Converts already-escaped plain text into clean email HTML paragraphs with clickable HTTPS links.
 */
export function convertEscapedTextToEmailHtml(escapedPlainText: string): string {
  const linkified = escapedPlainText.replace(
    /(https?:\/\/[^\s<]+)/gi,
    (url) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:#1C3B2B;font-weight:700;text-decoration:underline;">${url}</a>`
  );

  const paragraphs = linkified
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p style="margin:0 0 12px 0;line-height:1.7;">${block.replace(/\n/g, '<br />')}</p>`);

  return paragraphs.join('\n');
}

/**
 * Wraps email inner HTML inside Nutrishift's branded clinical RTL/LTR email shell
 * (`#1C3B2B` forest green header, `#C59B48` ochre accent line, clean white surface).
 */
export function renderBrandedClinicalEmailShell(input: {
  readonly subject: string;
  readonly innerHtml: string;
  readonly locale: TemplateLocale;
}): string {
  const isEn = input.locale === 'en';
  const dir = isEn ? 'ltr' : 'rtl';
  const align = isEn ? 'left' : 'right';
  const brandTitle = isEn ? 'NutriShift Clinical Portal' : 'عيادات نيوتري شيفت';
  const footerLine = isEn
    ? 'This is an automated clinical message from NutriShift Clinics. Please do not reply with sensitive medical data.'
    : 'هذه رسالة إكلينيكية آلية من عيادات نيوتري شيفت. نرجو عدم مشاركة رموز التحقق أو البيانات الحساسة.';

  return [
    `<!DOCTYPE html>`,
    `<html lang="${input.locale}" dir="${dir}">`,
    `<head><meta charset="utf-8" /><title>${escapeHtml(input.subject || brandTitle)}</title></head>`,
    `<body style="margin:0;padding:24px;background-color:#F9F8F6;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">`,
    `  <div dir="${dir}" style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;text-align:${align};">`,
    `    <div style="background:#1C3B2B;padding:18px 24px;border-bottom:3px solid #C59B48;">`,
    `      <div style="color:#E7C67A;font-size:15px;font-weight:700;letter-spacing:0.2px;">${brandTitle}</div>`,
    `    </div>`,
    `    <div style="padding:24px;font-size:14px;color:#1e293b;">`,
    `      ${input.innerHtml}`,
    `    </div>`,
    `    <div style="padding:14px 24px;background:#F9F8F6;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;line-height:1.5;">`,
    `      ${footerLine}`,
    `    </div>`,
    `  </div>`,
    `</body>`,
    `</html>`,
  ].join('\n');
}
