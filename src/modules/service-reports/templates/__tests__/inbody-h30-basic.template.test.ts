import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { STORAGE_CONFIG } from '@/config/storage';
import { buildExtractionEnvelopeSchema } from '@/modules/ai/extraction-prompt.builder';
import { INBODY_H30_BASIC_TEMPLATE, InBodyH30ExtractionSchema } from '../inbody-h30-basic.template';
import { validateTemplateInvariants } from '../register-templates';
import { buildInBodyCatalogServiceDefinition } from '../inbody-catalog.seed';

describe('INBODY_H30_BASIC_TEMPLATE & JSON Schema compliance', () => {
  it('binds documentCategory strictly to STORAGE_CONFIG.CATEGORIES', () => {
    expect(STORAGE_CONFIG.CATEGORIES).toContain(INBODY_H30_BASIC_TEMPLATE.documentCategory);
    expect(INBODY_H30_BASIC_TEMPLATE.serviceCode).toBe(DIAGNOSTICS_CONFIG.inbody.defaultServiceCode);
  });

  it('derives valid JSON Schema for AI extraction via native Zod v4 z.toJSONSchema()', () => {
    const envelopeSchema = buildExtractionEnvelopeSchema(InBodyH30ExtractionSchema);
    const jsonSchema = z.toJSONSchema(envelopeSchema) as {
      type?: string;
      properties?: Record<string, unknown>;
    };

    expect(jsonSchema.type).toBe('object');
    expect(jsonSchema.properties).toBeDefined();
    expect(jsonSchema.properties?.weightKg).toBeDefined();
    expect(jsonSchema.properties?.pbf).toBeDefined();
    expect(jsonSchema.properties?.smmKg).toBeDefined();
    expect(jsonSchema.properties?.visceralFatLevel).toBeDefined();
  });

  it('validates physiological BIA bounds loudly on out-of-range measurements', () => {
    const valid = InBodyH30ExtractionSchema.safeParse({
      weightKg: 76.5,
      pbf: 22.4,
      smmKg: 33.1,
      visceralFatLevel: 8,
    });
    expect(valid.success).toBe(true);

    const invalid = InBodyH30ExtractionSchema.safeParse({
      weightKg: 999,
      pbf: 120,
      visceralFatLevel: 80,
    });
    expect(invalid.success).toBe(false);
  });

  it('passes startup template invariant verification against registered sync targets and formulas', () => {
    const knownTargets = new Set<string>([
      DIAGNOSTICS_CONFIG.sync.targetIds.inbodyAssessments,
      DIAGNOSTICS_CONFIG.sync.targetIds.erpnextVitalSigns,
    ]);
    expect(() => validateTemplateInvariants(INBODY_H30_BASIC_TEMPLATE, knownTargets)).not.toThrow();

    const catalogItem = buildInBodyCatalogServiceDefinition();
    expect(catalogItem.item_code).toBe('SRV-INBODY-BASIC');
    expect(catalogItem.service_type).toBe('inbody_scan');
  });
});
