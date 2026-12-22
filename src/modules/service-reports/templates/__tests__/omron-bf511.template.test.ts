import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { STORAGE_CONFIG } from '@/config/storage';
import { buildExtractionEnvelopeSchema } from '@/modules/ai/extraction-prompt.builder';
import { formulaRegistry } from '../../domain/formulas/formula-registry';
import { registerBodyCompositionFormulas } from '../../domain/formulas/body-composition.calc';
import { FORMULA_ID } from '../../domain/service-report-template.types';
import {
  OMRON_BF511_TEMPLATE,
  OmronBf511ExtractionSchema,
  OmronBf511VerifiedValuesSchema,
} from '../omron-bf511.template';
import { validateTemplateInvariants } from '../register-templates';
import {
  buildAllBodyCompositionCatalogServiceDefinitions,
  verifyAndSeedAllBodyCompositionCatalogServices,
} from '../inbody-catalog.seed';

describe('OMRON_BF511_TEMPLATE, formulas & catalog seeding', () => {
  it('binds documentCategory and serviceCode from DIAGNOSTICS_CONFIG', () => {
    expect(STORAGE_CONFIG.CATEGORIES).toContain(OMRON_BF511_TEMPLATE.documentCategory);
    expect(OMRON_BF511_TEMPLATE.serviceCode).toBe(DIAGNOSTICS_CONFIG.inbody.omronBf511.serviceCode);
    expect(OMRON_BF511_TEMPLATE.templateId).toBe(DIAGNOSTICS_CONFIG.inbody.omronBf511.templateId);
  });

  it('derives valid JSON Schema and validates Omron BF511 physiological bounds (including 385 kcal BMR and 1-30 visceral fat)', () => {
    const envelopeSchema = buildExtractionEnvelopeSchema(OmronBf511ExtractionSchema);
    const jsonSchema = z.toJSONSchema(envelopeSchema) as {
      type?: string;
      properties?: Record<string, unknown>;
    };

    expect(jsonSchema.type).toBe('object');
    expect(jsonSchema.properties?.smmPercent).toBeDefined();
    expect(jsonSchema.properties?.visceralFatLevel).toBeDefined();

    const valid = OmronBf511VerifiedValuesSchema.safeParse({
      weightKg: 72.5,
      heightCm: 170,
      bmi: 25.1,
      smmPercent: 34.2,
      pbf: 26.8,
      visceralFatLevel: 22,
      bmrKcal: 385,
      deviceModel: 'OMRON_BF511',
    });
    expect(valid.success).toBe(true);

    const invalid = OmronBf511VerifiedValuesSchema.safeParse({
      weightKg: 999,
      smmPercent: 95,
      visceralFatLevel: 80,
    });
    expect(invalid.success).toBe(false);
  });

  it('computes smmKg from weightKg and smmPercent via FormulaRegistry', () => {
    registerBodyCompositionFormulas();
    const smmKg = formulaRegistry.compute(FORMULA_ID.SMM_KG_FROM_PERCENT, {
      weightKg: 80,
      smmPercent: 35,
    });
    expect(smmKg).toBe(28);
  });

  it('passes template invariant checks and seeds H30, H40, and Omron BF511 catalog items idempotently', async () => {
    const knownTargets = new Set<string>([
      DIAGNOSTICS_CONFIG.sync.targetIds.inbodyAssessments,
      DIAGNOSTICS_CONFIG.sync.targetIds.erpnextVitalSigns,
    ]);
    expect(() => validateTemplateInvariants(OMRON_BF511_TEMPLATE, knownTargets)).not.toThrow();

    const definitions = buildAllBodyCompositionCatalogServiceDefinitions();
    expect(definitions.map((d) => d.item_code)).toEqual([
      'SRV-INBODY-BASIC',
      'SRV-INBODY-H40',
      'SRV-INBODY-OMRON-BF511',
    ]);

    const syncService = vi.fn().mockResolvedValue(undefined);
    const putErpNextItem = vi.fn().mockResolvedValue({});
    const results = await verifyAndSeedAllBodyCompositionCatalogServices({
      syncService,
      getCompanyProfile: () =>
        ({
          companyName: 'Nutrishift Clinic',
          abbr: 'NC',
        }) as never,
      getErpNextItem: async () => ({ item_defaults: [] }),
      putErpNextItem,
    });

    expect(results).toHaveLength(3);
    expect(results[2].service.item_code).toBe('SRV-INBODY-OMRON-BF511');
    expect(results[2].incomeAccount).toContain('4130 - InBody Body Composition Analysis Fees');
    expect(syncService).toHaveBeenCalledTimes(3);
    expect(putErpNextItem).toHaveBeenCalledTimes(3);
  });
});
