import { z } from 'zod';
import type {
  InternalFormSchemaDefinition,
  InternalFormField,
} from '@/modules/assessments/domain/assessment.types';

/**
 * Compiles a dynamic form definition into a runtime Zod object validator.
 * Used for both client-side react-hook-form validation and server-side action validation.
 */
export function compileDynamicFormZodSchema(
  definition: InternalFormSchemaDefinition
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const section of definition.sections) {
    for (const field of section.fields) {
      shape[field.id] = compileFieldValidator(field);
    }
  }

  return z.object(shape);
}

function compileFieldValidator(field: InternalFormField): z.ZodTypeAny {
  switch (field.type) {
    case 'number': {
      let numSchema = z.coerce.number();
      if (typeof field.min === 'number') {
        numSchema = numSchema.min(field.min, `القيمة يجب أن لا تقل عن ${field.min}`);
      }
      if (typeof field.max === 'number') {
        numSchema = numSchema.max(field.max, `القيمة يجب أن لا تزيد عن ${field.max}`);
      }
      if (field.required) {
        return numSchema;
      }
      return numSchema.optional().nullable().or(z.literal(''));
    }

    case 'scale': {
      const minVal = typeof field.min === 'number' ? field.min : 1;
      const maxVal = typeof field.max === 'number' ? field.max : 10;
      const scaleSchema = z.coerce
        .number()
        .min(minVal, `التقييم يجب ألا يقل عن ${minVal}`)
        .max(maxVal, `التقييم يجب ألا يزيد عن ${maxVal}`);

      if (field.required) {
        return scaleSchema;
      }
      return scaleSchema.optional().nullable();
    }

    case 'select':
    case 'radio': {
      const validOptions = field.options?.map((o) => o.value) || [];
      if (field.required) {
        if (validOptions.length > 0) {
          return z
            .string()
            .min(1, 'هذا الحقل مطلوب')
            .refine((val) => validOptions.includes(val), {
              message: 'القيمة المحددة غير صالحة',
            });
        }
        return z.string().min(1, 'هذا الحقل مطلوب');
      }
      return z.string().optional().or(z.literal(''));
    }

    case 'checkbox': {
      return z.boolean().optional().default(false);
    }

    case 'date': {
      if (field.required) {
        return z.string().min(1, 'يرجى اختيار التاريخ');
      }
      return z.string().optional().or(z.literal(''));
    }

    case 'textarea':
    case 'text':
    default: {
      if (field.required) {
        return z.string().trim().min(1, 'هذا الحقل مطلوب');
      }
      return z.string().trim().optional().or(z.literal(''));
    }
  }
}
