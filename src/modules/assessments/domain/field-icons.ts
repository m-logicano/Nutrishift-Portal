import type { InternalFormSchemaDefinition } from '@/modules/assessments/domain/assessment.types';
import { SEEDED_ASSESSMENT_FORMS } from '@/config/forms/seed-catalog';

/**
 * Extracts a dictionary of `fieldId -> iconName` from a validated form schema definition.
 */
export function extractFieldIconsFromSchema(
  schema?: InternalFormSchemaDefinition | null
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!schema?.sections) return result;

  for (const section of schema.sections) {
    for (const field of section.fields) {
      if (field.icon) {
        result[field.id] = field.icon;
      }
    }
  }

  return result;
}

/**
 * Default fallback icon dictionary derived dynamically from the seeded platform forms catalog.
 */
export function getDefaultFieldIcons(): Record<string, string> {
  const result: Record<string, string> = {};
  for (const form of SEEDED_ASSESSMENT_FORMS) {
    if (form.formSchema) {
      Object.assign(result, extractFieldIconsFromSchema(form.formSchema));
    }
  }
  return result;
}
