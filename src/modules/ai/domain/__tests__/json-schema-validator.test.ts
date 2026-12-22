import { describe, expect, it } from 'vitest';
import {
  buildJsonSchemaFromWorkflowDescriptors,
  validateAgainstJsonSchema,
} from '../json-schema-validator';

describe('json-schema-validator', () => {
  it('compiles workflow field descriptors into strict JSON Schema and validates payloads', () => {
    const schema = buildJsonSchemaFromWorkflowDescriptors([
      { key: 'riskLevel', type: 'string', required: true },
      { key: 'bmi', type: 'number', required: true },
      { key: 'needsFollowUp', type: 'boolean', required: true },
      { key: 'flags', type: 'string_array', required: false },
    ]);

    const ok = validateAgainstJsonSchema(
      { riskLevel: 'high', bmi: 31.4, needsFollowUp: true, flags: ['HbA1c'] },
      schema
    );
    expect(ok.ok).toBe(true);

    const missingReq = validateAgainstJsonSchema(
      { riskLevel: 'low', needsFollowUp: false },
      schema
    );
    expect(missingReq.ok).toBe(false);
    if (!missingReq.ok) {
      expect(missingReq.errors.join(' ')).toContain('bmi');
    }

    const extraProp = validateAgainstJsonSchema(
      { riskLevel: 'low', bmi: 22, needsFollowUp: false, rogue: 123 },
      schema
    );
    expect(extraProp.ok).toBe(false);
  });

  it('validates enum, array items, numeric ranges, and nullable unions', () => {
    const schema = {
      type: 'object',
      properties: {
        category: { type: 'string', enum: ['urgent', 'routine'] },
        confidence: { type: 'number', minimum: 0, maximum: 1 },
        note: { type: ['string', 'null'] },
      },
      required: ['category', 'confidence'],
      additionalProperties: false,
    };

    expect(
      validateAgainstJsonSchema({ category: 'urgent', confidence: 0.92, note: null }, schema).ok
    ).toBe(true);
    expect(
      validateAgainstJsonSchema({ category: 'unknown', confidence: 1.5 }, schema).ok
    ).toBe(false);
  });
});
