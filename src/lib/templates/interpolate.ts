const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);
const TEMPLATE_INLINE_REGEX = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

/**
 * Safely reads a nested property by dot-path while blocking prototype-pollution segments.
 */
export function lookupDotPathValue(
  context: Readonly<Record<string, unknown>>,
  dotPath: string
): unknown {
  const segments = dotPath.split('.').filter(Boolean);
  if (segments.length === 0) return undefined;

  let cursor: unknown = context;
  for (const seg of segments) {
    if (FORBIDDEN_SEGMENTS.has(seg)) {
      return undefined;
    }
    if (cursor === null || cursor === undefined || typeof cursor !== 'object') {
      return undefined;
    }
    const record = cursor as Record<string, unknown>;
    if (!Object.prototype.hasOwnProperty.call(record, seg)) {
      return undefined;
    }
    cursor = record[seg];
  }
  return cursor;
}

/**
 * Interpolates inline `{{var.path}}` placeholders against a context record.
 * Unknown or nullish placeholders resolve to empty strings.
 */
export function interpolateTemplateString(
  template: string,
  context: Readonly<Record<string, unknown>>
): string {
  return template.replace(TEMPLATE_INLINE_REGEX, (_match, pathKey: string) => {
    const val = lookupDotPathValue(context, pathKey);
    if (val === undefined || val === null) return '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      return String(val);
    }
    return JSON.stringify(val);
  });
}
