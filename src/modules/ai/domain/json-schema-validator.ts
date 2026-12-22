import type { WorkflowOutputFieldDescriptor } from './ai-execution.types';

function descriptorToJsonSchemaProperty(field: WorkflowOutputFieldDescriptor): Record<string, unknown> {
  const base: Record<string, unknown> = field.description ? { description: field.description } : {};
  switch (field.type) {
    case 'number':
      return { ...base, type: 'number' };
    case 'boolean':
      return { ...base, type: 'boolean' };
    case 'string_array':
      return { ...base, type: 'array', items: { type: 'string' } };
    case 'string':
    default:
      return { ...base, type: 'string' };
  }
}

/**
 * Compiles simplified workflow field descriptors into a strict JSON Schema object.
 */
export function buildJsonSchemaFromWorkflowDescriptors(
  fields: readonly WorkflowOutputFieldDescriptor[]
): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const field of fields) {
    properties[field.key] = descriptorToJsonSchemaProperty(field);
    if (field.required !== false) {
      required.push(field.key);
    }
  }

  return {
    type: 'object',
    properties,
    required,
    additionalProperties: false,
  };
}

function matchesPrimitiveType(value: unknown, expectedType: string): boolean {
  if (expectedType === 'null') return value === null;
  if (expectedType === 'string') return typeof value === 'string';
  if (expectedType === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (expectedType === 'integer') return typeof value === 'number' && Number.isInteger(value);
  if (expectedType === 'boolean') return typeof value === 'boolean';
  if (expectedType === 'array') return Array.isArray(value);
  if (expectedType === 'object') return typeof value === 'object' && value !== null && !Array.isArray(value);
  return true;
}

function validateNode(
  value: unknown,
  schema: Record<string, unknown>,
  path: string,
  errors: string[]
): void {
  const rawType = schema.type;
  if (typeof rawType === 'string') {
    if (!matchesPrimitiveType(value, rawType)) {
      errors.push(`${path}: expected ${rawType}`);
      return;
    }
  } else if (Array.isArray(rawType)) {
    const allowed = rawType.some((t) => typeof t === 'string' && matchesPrimitiveType(value, t));
    if (!allowed) {
      errors.push(`${path}: expected one of [${rawType.join(', ')}]`);
      return;
    }
  }

  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    errors.push(`${path}: value not in allowed enum`);
    return;
  }

  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) {
      errors.push(`${path}: value ${value} < minimum ${schema.minimum}`);
    }
    if (typeof schema.maximum === 'number' && value > schema.maximum) {
      errors.push(`${path}: value ${value} > maximum ${schema.maximum}`);
    }
  }

  if (typeof value === 'string') {
    if (typeof schema.minLength === 'number' && value.length < schema.minLength) {
      errors.push(`${path}: string shorter than minLength ${schema.minLength}`);
    }
    if (typeof schema.maxLength === 'number' && value.length > schema.maxLength) {
      errors.push(`${path}: string exceeds maxLength ${schema.maxLength}`);
    }
  }

  if (Array.isArray(value) && schema.items && typeof schema.items === 'object') {
    value.forEach((item, idx) =>
      validateNode(item, schema.items as Record<string, unknown>, `${path}[${idx}]`, errors)
    );
  }

  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const req = Array.isArray(schema.required) ? (schema.required as string[]) : [];
    for (const reqKey of req) {
      if (!(reqKey in record) || record[reqKey] === undefined) {
        errors.push(`${path}.${reqKey}: required property missing`);
      }
    }
    const props = (schema.properties as Record<string, unknown> | undefined) ?? {};
    for (const [k, v] of Object.entries(record)) {
      if (k in props && props[k] && typeof props[k] === 'object') {
        validateNode(v, props[k] as Record<string, unknown>, `${path}.${k}`, errors);
      } else if (schema.additionalProperties === false) {
        errors.push(`${path}.${k}: unexpected additional property`);
      }
    }
  }
}

/**
 * Validates parsed JSON output against a runtime JSON Schema object for workflow extraction nodes.
 */
export function validateAgainstJsonSchema(
  data: unknown,
  jsonSchema: Readonly<Record<string, unknown>>
): { readonly ok: true; readonly data: unknown } | { readonly ok: false; readonly errors: readonly string[] } {
  const errors: string[] = [];
  validateNode(data, jsonSchema as Record<string, unknown>, '$', errors);
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data };
}
