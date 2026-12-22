import { z } from 'zod';
import { AI_CONFIG } from '@/config/ai';
import type { AIProviderFieldDescriptor } from './ai-provider.types';
import { ProviderConfigError } from './ai.errors';
import { getByDotPath, setByDotPath } from './mapping-evaluator';

function assertSafeFieldDescriptors(fields: readonly AIProviderFieldDescriptor[]): void {
  if (fields.length > AI_CONFIG.security.maxSchemaFields) {
    throw new ProviderConfigError(
      `Schema defines ${fields.length} fields, exceeding max limit of ${AI_CONFIG.security.maxSchemaFields}.`
    );
  }
  const seen = new Set<string>();
  for (const field of fields) {
    for (const seg of field.key.split('.')) {
      if ((AI_CONFIG.forbiddenPathSegments as readonly string[]).includes(seg)) {
        throw new ProviderConfigError(`Forbidden field key segment "${seg}" in "${field.key}".`);
      }
    }
    if (seen.has(field.key)) {
      throw new ProviderConfigError(`Duplicate field descriptor key "${field.key}".`);
    }
    seen.add(field.key);
  }
}

function buildStringFieldSchema(field: AIProviderFieldDescriptor, isOptional: boolean): z.ZodTypeAny {
  let schema: z.ZodString = z.string();
  if (!isOptional) {
    schema = schema.min(1, `${field.labelEn} is required`);
  }
  if (field.validation?.minLength !== undefined && !isOptional) {
    schema = schema.min(field.validation.minLength);
  }
  if (field.validation?.maxLength !== undefined) {
    schema = schema.max(field.validation.maxLength);
  }
  if (field.fieldType === 'url') {
    const base = isOptional ? z.string().url().or(z.literal('')) : z.string().url();
    return isOptional ? base.optional() : base;
  }
  if (field.validation?.pattern) {
    const regex = new RegExp(field.validation.pattern);
    if (isOptional) {
      return schema.refine((v) => v === '' || regex.test(v), `Invalid format for ${field.key}`).optional();
    }
    schema = schema.regex(regex);
  }
  return isOptional ? schema.optional() : schema;
}

function buildSingleFieldZod(
  field: AIProviderFieldDescriptor,
  mode: 'create' | 'update'
): z.ZodTypeAny {
  const isRequiredNow = field.required && !(mode === 'update' && field.secret);
  const isOptional = !isRequiredNow;

  if (field.fieldType === 'number') {
    let num = z.coerce.number().finite();
    if (field.validation?.min !== undefined) num = num.min(field.validation.min);
    if (field.validation?.max !== undefined) num = num.max(field.validation.max);
    return isOptional ? num.optional() : num;
  }
  if (field.fieldType === 'boolean') {
    return isOptional ? z.coerce.boolean().optional() : z.coerce.boolean();
  }
  if (field.fieldType === 'select' && field.validation?.enumOptions?.length) {
    const values = field.validation.enumOptions.map((opt) => opt.value) as [string, ...string[]];
    const enumSchema = z.enum(values);
    return isOptional ? enumSchema.optional() : enumSchema;
  }
  if (field.fieldType === 'json') {
    const jsonSchema = z.union([z.record(z.string(), z.unknown()), z.array(z.unknown()), z.string()]);
    return isOptional ? jsonSchema.optional() : jsonSchema;
  }
  return buildStringFieldSchema(field, isOptional);
}

interface FieldSchemaTree {
  [segment: string]: z.ZodTypeAny | FieldSchemaTree;
}

function buildZodFromTree(tree: FieldSchemaTree): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [key, node] of Object.entries(tree)) {
    shape[key] = node instanceof z.ZodType ? node : buildZodFromTree(node).optional();
  }
  return z.object(shape).strict();
}

/**
 * Dynamically compiles a strict runtime Zod validator from provider `credentialSchema`
 * or `modelConfigSchema` field descriptors, supporting dot-path nested keys.
 */
export function compileDynamicFieldSchema(
  fields: readonly AIProviderFieldDescriptor[],
  options: { readonly mode: 'create' | 'update' } = { mode: 'create' }
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  assertSafeFieldDescriptors(fields);
  const rootTree: FieldSchemaTree = {};

  for (const field of fields) {
    const segments = field.key.split('.');
    let cursor: FieldSchemaTree = rootTree;
    for (let idx = 0; idx < segments.length - 1; idx++) {
      const seg = segments[idx];
      const existing = cursor[seg];
      if (!existing || existing instanceof z.ZodType) {
        cursor[seg] = {};
      }
      cursor = cursor[seg] as FieldSchemaTree;
    }
    const leaf = segments[segments.length - 1];
    cursor[leaf] = buildSingleFieldZod(field, options.mode);
  }

  return buildZodFromTree(rootTree);
}

function maskSecretString(raw: string): string {
  const trimmed = raw.trim();
  const prefixLen = AI_CONFIG.security.secretMaskVisiblePrefix;
  const suffixLen = AI_CONFIG.security.secretMaskVisibleSuffix;
  if (trimmed.length <= prefixLen + suffixLen + 2) {
    return '••••';
  }
  return `${trimmed.slice(0, prefixLen)}••••${trimmed.slice(-suffixLen)}`;
}

/**
 * Generates non-sensitive preview hints (`AIza••••9x2Q`) safe to store unencrypted and show in UI.
 */
export function buildCredentialHints(
  fields: readonly AIProviderFieldDescriptor[],
  plaintext: Readonly<Record<string, unknown>>
): Record<string, string> {
  const hints: Record<string, string> = {};
  for (const field of fields) {
    const raw = getByDotPath(plaintext, field.key);
    if (raw === undefined || raw === null) continue;
    const str = typeof raw === 'string' ? raw.trim() : String(raw);
    if (str.length === 0) continue;
    hints[field.key] = field.secret ? maskSecretString(str) : str.slice(0, 120);
  }
  return hints;
}

/**
 * Merges updated credentials onto existing decrypted values, preserving untouched secret fields
 * whenever blank (`""`) or `undefined` values are submitted during account edits / rotation.
 */
export function mergeRotatedCredentials(
  fields: readonly AIProviderFieldDescriptor[],
  existingPlaintext: Readonly<Record<string, unknown>>,
  patch: Readonly<Record<string, unknown>>
): Record<string, unknown> {
  assertSafeFieldDescriptors(fields);
  const merged: Record<string, unknown> = structuredClone(existingPlaintext);

  for (const field of fields) {
    const incoming = getByDotPath(patch, field.key);
    if (field.secret) {
      if (typeof incoming === 'string' && incoming.trim().length > 0) {
        setByDotPath(merged, field.key, incoming.trim());
      } else if (incoming !== undefined && incoming !== null && typeof incoming !== 'string') {
        setByDotPath(merged, field.key, incoming);
      }
      continue;
    }

    if (incoming !== undefined) {
      setByDotPath(merged, field.key, incoming);
    }
  }

  return merged;
}
