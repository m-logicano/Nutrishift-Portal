import type { AIProviderFieldDescriptor } from '../domain/ai-provider.types';
import { ProviderConfigError } from '../domain/ai.errors';
import { compileDynamicFieldSchema } from '../domain/dynamic-schema-compiler';
import { getByDotPath, validateAiEndpointUrl } from '../domain/mapping-evaluator';

/**
 * Validates dynamic account credentials against the provider's schema and checks
 * URL fields against SSRF guard rules when non-empty.
 */
export function UpsertAIAccountInputSchemaFromFields(
  fields: readonly AIProviderFieldDescriptor[],
  rawCredentials: Readonly<Record<string, unknown>>,
  mode: 'create' | 'update'
): Record<string, unknown> {
  const schema = compileDynamicFieldSchema(fields, { mode });
  const parsed = schema.safeParse(rawCredentials);
  if (!parsed.success) {
    throw new ProviderConfigError(`Invalid provider credentials: ${parsed.error.message}`);
  }

  for (const field of fields) {
    if (field.fieldType === 'url') {
      const val = getByDotPath(parsed.data, field.key);
      if (typeof val === 'string' && val.trim().length > 0) {
        validateAiEndpointUrl(val.trim());
      }
    }
  }
  return parsed.data;
}
