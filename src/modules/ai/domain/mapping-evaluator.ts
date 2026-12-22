import net from 'node:net';
import { AI_CONFIG } from '@/config/ai';
import { ProviderConfigError } from './ai.errors';
import { getByDotPath, setByDotPath } from './dot-path';

export { getByDotPath, setByDotPath };

const TEMPLATE_EXACT_REGEX = /^\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}$/;
const TEMPLATE_INLINE_REGEX = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

/**
 * Resolves exact `"{{var.path}}"` values without stringify corruption and interpolates
 * inline `"Prefix {{var.path}}"` strings safely.
 */
export function resolveTemplateString(
  template: string,
  context: Readonly<Record<string, unknown>>
): unknown {
  const exactMatch = TEMPLATE_EXACT_REGEX.exec(template.trim());
  if (exactMatch) {
    return getByDotPath(context, exactMatch[1]);
  }
  return template.replace(TEMPLATE_INLINE_REGEX, (_match, pathKey: string) => {
    const val = getByDotPath(context, pathKey);
    if (val === undefined || val === null) return '';
    return typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean'
      ? String(val)
      : JSON.stringify(val);
  });
}

/**
 * Recursively evaluates declarative AST body/header templates against execution context.
 */
export function compileTemplateObject(
  template: unknown,
  context: Readonly<Record<string, unknown>>
): unknown {
  if (typeof template === 'string') {
    return resolveTemplateString(template, context);
  }
  if (Array.isArray(template)) {
    return template.map((item) => compileTemplateObject(item, context));
  }
  if (template !== null && typeof template === 'object') {
    const proto = Object.getPrototypeOf(template);
    if (proto !== Object.prototype && proto !== null) {
      throw new ProviderConfigError('Non-plain prototype rejected inside mapping template.');
    }
    const out: Record<string, unknown> = {};
    for (const key of Object.getOwnPropertyNames(template)) {
      if ((AI_CONFIG.forbiddenPathSegments as readonly string[]).includes(key)) {
        throw new ProviderConfigError(`Forbidden key "${key}" inside mapping template.`);
      }
      const val = (template as Record<string, unknown>)[key];
      const resolved = compileTemplateObject(val, context);
      if (resolved !== undefined) {
        out[key] = resolved;
      }
    }
    return out;
  }
  return template;
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) return true;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function extractMappedIpv4FromIpv6(lowerIpv6: string): string | null {
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(lowerIpv6);
  if (dotted) return dotted[1];
  const hexGroups = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(lowerIpv6);
  if (!hexGroups) return null;
  const hi = Number.parseInt(hexGroups[1], 16);
  const lo = Number.parseInt(hexGroups[2], 16);
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    return isPrivateIpv4(lower);
  }
  if (ipVersion === 6) {
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
    const mappedV4 = extractMappedIpv4FromIpv6(lower);
    if (mappedV4) return isPrivateIpv4(mappedV4);
  }
  return false;
}

/**
 * Validates AI provider base/endpoint URLs against SSRF attack vectors.
 */
export function validateAiEndpointUrl(
  rawUrl: string,
  options?: { readonly allowPrivateEndpoints?: boolean; readonly nodeEnv?: string }
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ProviderConfigError(`Invalid AI endpoint URL: "${rawUrl}".`);
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ProviderConfigError(`Unsupported endpoint protocol "${parsed.protocol}" in "${rawUrl}".`);
  }

  const allowPrivate =
    options?.allowPrivateEndpoints ??
    process.env[AI_CONFIG.security.allowPrivateEndpointsEnv] === 'true';
  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV;

  if (!allowPrivate && nodeEnv === 'production' && parsed.protocol !== 'https:') {
    throw new ProviderConfigError(`Plain HTTP AI endpoints are disallowed in production: "${rawUrl}".`);
  }
  if (!allowPrivate && isBlockedHostname(parsed.hostname)) {
    throw new ProviderConfigError(`Endpoint hostname blocked by SSRF guard: "${parsed.hostname}".`);
  }
  return parsed;
}

function normalizeSchemaNode(node: Record<string, unknown>, strictMode: boolean): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === '$schema') continue;
    copy[k] = v;
  }

  if (copy.type === 'object' && copy.properties && typeof copy.properties === 'object') {
    const props = copy.properties as Record<string, unknown>;
    const existingReq = new Set(Array.isArray(copy.required) ? (copy.required as string[]) : []);
    const normalizedProps: Record<string, unknown> = {};
    const allKeys: string[] = [];

    for (const [propKey, propSchema] of Object.entries(props)) {
      allKeys.push(propKey);
      let child =
        propSchema && typeof propSchema === 'object'
          ? normalizeSchemaNode(propSchema as Record<string, unknown>, strictMode)
          : {};
      if (strictMode && !existingReq.has(propKey) && typeof child.type === 'string' && child.type !== 'null') {
        child = { ...child, type: [child.type, 'null'] };
      }
      normalizedProps[propKey] = child;
    }

    copy.properties = normalizedProps;
    if (strictMode) {
      copy.required = allKeys;
      copy.additionalProperties = false;
    }
  }

  if (copy.type === 'array' && copy.items && typeof copy.items === 'object') {
    copy.items = normalizeSchemaNode(copy.items as Record<string, unknown>, strictMode);
  }
  return copy;
}

/**
 * Adapts a JSON Schema to satisfy protocol strict-mode invariants (e.g. OpenAI `strict: true`).
 */
export function normalizeJsonSchemaForProtocol(
  jsonSchema: Readonly<Record<string, unknown>>,
  options: { readonly strictMode: boolean }
): Record<string, unknown> {
  return normalizeSchemaNode(jsonSchema as Record<string, unknown>, options.strictMode);
}
