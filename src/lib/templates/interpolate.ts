const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);
const TEMPLATE_INLINE_REGEX = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
const TEMPLATE_SECTION_REGEX =
  /\{\{\s*#\s*([a-zA-Z0-9_.-]+)\s*\}\}([\s\S]*?)\{\{\s*\/\s*\1\s*\}\}/g;
const TEMPLATE_SECTION_OPEN_REGEX = /\{\{\s*#\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
const TEMPLATE_SECTION_CLOSE_REGEX = /\{\{\s*\/\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
const MAX_SECTION_PASSES = 6;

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

function isTruthyTemplateValue(value: unknown): boolean {
  if (value === undefined || value === null || value === false) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return Number.isFinite(value) && value !== 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function resolveSections(
  template: string,
  context: Readonly<Record<string, unknown>>
): string {
  let result = template;
  for (let pass = 0; pass < MAX_SECTION_PASSES; pass++) {
    let changed = false;
    result = result.replace(
      TEMPLATE_SECTION_REGEX,
      (_match, key: string, inner: string) => {
        changed = true;
        const val = lookupDotPathValue(context, key);
        return isTruthyTemplateValue(val) ? inner : '';
      }
    );
    if (!changed) break;
  }
  return result;
}

function collapseExcessBlankLines(text: string): string {
  return text.replace(/\n{3,}/g, '\n\n');
}

function stringifyPlaceholderValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return String(value);
  }
  return JSON.stringify(value);
}

export interface InterpolateOptions {
  readonly transformValue?: (key: string, formatted: string) => string;
  readonly collapseBlankLines?: boolean;
}

/**
 * Interpolates Mustache-style conditional sections (`{{#var}}...{{/var}}`)
 * and inline `{{var.path}}` placeholders against a context record.
 * Unknown or nullish placeholders resolve to empty strings.
 */
export function interpolateTemplateString(
  template: string,
  context: Readonly<Record<string, unknown>>,
  options?: InterpolateOptions
): string {
  const withSections = resolveSections(template, context);
  const replaced = withSections.replace(
    TEMPLATE_INLINE_REGEX,
    (_match, pathKey: string) => {
      const val = lookupDotPathValue(context, pathKey);
      const formatted = stringifyPlaceholderValue(val);
      return options?.transformValue
        ? options.transformValue(pathKey, formatted)
        : formatted;
    }
  );
  if (options?.collapseBlankLines === false) {
    return replaced;
  }
  return collapseExcessBlankLines(replaced);
}

/**
 * Extracts all unique variable names referenced by `{{var}}` or `{{#var}}...{{/var}}`
 * placeholders in a template string (excluding prototype-pollution segments).
 */
export function extractTemplatePlaceholders(template: string): string[] {
  const found = new Set<string>();
  const collect = (regex: RegExp): void => {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(template)) !== null) {
      const key = match[1]?.trim();
      if (!key) continue;
      const segments = key.split('.');
      if (segments.some((s) => FORBIDDEN_SEGMENTS.has(s))) continue;
      found.add(key);
    }
  };
  collect(TEMPLATE_INLINE_REGEX);
  collect(TEMPLATE_SECTION_OPEN_REGEX);
  collect(TEMPLATE_SECTION_CLOSE_REGEX);
  return Array.from(found);
}
