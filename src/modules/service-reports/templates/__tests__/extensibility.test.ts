import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { z } from 'zod';
import { describe, expect, it, vi } from 'vitest';
import { DocumentExtractionReview } from '@/components/diagnostics/DocumentExtractionReview';
import {
  buildExtractionEnvelopeSchema,
  buildStructuredExtractionPrompt,
} from '@/modules/ai/extraction-prompt.builder';
import { executeProfileSync } from '@/modules/service-reports/application/execute-profile-sync.service';
import { verifyServiceReport } from '@/modules/service-reports/application/verify-report.service';
import { formulaRegistry } from '@/modules/service-reports/domain/formulas/formula-registry';
import type { ServiceReportTemplate } from '@/modules/service-reports/domain/service-report-template.types';
import type { ServiceReportRecord } from '@/modules/service-reports/domain/service-report.types';
import type { ISyncAdapter } from '@/modules/service-reports/domain/sync-adapter.port';
import { syncAdapterRegistry } from '@/modules/service-reports/infrastructure/sync-adapter-registry';
import {
  ensureServiceReportTemplatesRegistered,
  validateRegisteredTemplatesAgainstAdapters,
  validateTemplateInvariants,
} from '../register-templates';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { serviceReportTemplateRegistry } from '../template-registry';

const RMR_FORMULA_KEY = 'ext_test_rmr_rq';
const RMR_TARGET_ID = 'ext_test_rmr_ledger' as const;

declare module '@/modules/service-reports/domain/sync-rule.types' {
  interface SyncTargetPayloads {
    ext_test_rmr_ledger: {
      measuredRmr: number;
      oxygenUptake: number;
      rq: number;
    };
  }
}

const RmrSchema = z.object({
  vo2MlMin: z.number().min(50).max(1500),
  vco2MlMin: z.number().min(40).max(1500),
  respiratoryQuotient: z.number().min(0.5).max(1.5).optional(),
  rmrKcal: z.number().min(500).max(6000),
});

const RMR_TEST_TEMPLATE: ServiceReportTemplate = {
  templateId: 'tpl-rmr-test-v1',
  serviceCode: 'SRV-RMR-TEST',
  nameEn: 'Resting Metabolic Rate (Indirect Calorimetry)',
  nameAr: 'قياس معدل الأيض أثناء الراحة',
  documentCategory: 'General Document',
  extractionSchema: RmrSchema,
  verifiedValuesSchema: RmrSchema,
  supplementaryExtractionHint:
    'Extract VO2, VCO2 (mL/min), and measured RMR (kcal/day) from indirect calorimetry report.',
  fields: [
    {
      key: 'vo2MlMin',
      labelEn: 'VO2 Consumption',
      labelAr: 'استهلاك الأكسجين VO2',
      unit: 'mL/min',
      dataType: 'decimal',
      required: true,
      aiExtractable: true,
    },
    {
      key: 'vco2MlMin',
      labelEn: 'VCO2 Production',
      labelAr: 'إنتاج CO2',
      unit: 'mL/min',
      dataType: 'decimal',
      required: true,
      aiExtractable: true,
    },
    {
      key: 'respiratoryQuotient',
      labelEn: 'Respiratory Quotient',
      labelAr: 'معامل التنفس RQ',
      dataType: 'ratio',
      required: false,
      aiExtractable: true,
      computedFormula: RMR_FORMULA_KEY,
      dependsOn: ['vo2MlMin', 'vco2MlMin'],
    },
    {
      key: 'rmrKcal',
      labelEn: 'Measured RMR',
      labelAr: 'معدل الأيض المقاس',
      unit: 'kcal/day',
      dataType: 'integer',
      required: true,
      aiExtractable: true,
    },
  ],
  syncRules: [
    {
      targetId: RMR_TARGET_ID,
      enabled: true,
      fieldMapping: {
        measuredRmr: 'rmrKcal',
        oxygenUptake: 'vo2MlMin',
        rq: 'respiratoryQuotient',
      },
    },
  ],
};

describe('Open/Closed Extensibility Proof: Second Template + Formula + Adapter (US4)', () => {
  it('fails loud when a template references an unregistered sync adapter or unknown field', () => {
    formulaRegistry.register(RMR_FORMULA_KEY, (inputs) => {
      const vo2 = Number(inputs.vo2MlMin);
      const vco2 = Number(inputs.vco2MlMin);
      return Number.isFinite(vo2) && vo2 > 0 ? Math.round((vco2 / vo2) * 100) / 100 : null;
    });

    expect(() => validateTemplateInvariants(RMR_TEST_TEMPLATE, new Set(['unrelated_target']))).toThrow(
      /unregistered sync target/
    );

    const brokenFieldTemplate: ServiceReportTemplate = {
      ...RMR_TEST_TEMPLATE,
      templateId: 'tpl-rmr-broken-field',
      syncRules: [{ targetId: RMR_TARGET_ID, enabled: true, fieldMapping: { measuredRmr: 'missingFieldKey' } }],
    };
    expect(() => validateTemplateInvariants(brokenFieldTemplate, new Set<string>([RMR_TARGET_ID]))).toThrow(
      /unknown field/
    );
  });

  it('runs a newly registered template end-to-end across AI prompt, UI review, verify, and sync with zero core changes', async () => {
    const syncSpy = vi.fn().mockResolvedValue({ externalRecordId: 'RMR-ROW-1' });
    const mockAdapter: ISyncAdapter = { targetId: RMR_TARGET_ID, sync: syncSpy };

    formulaRegistry.register(RMR_FORMULA_KEY, (inputs) => {
      const vo2 = Number(inputs.vo2MlMin);
      const vco2 = Number(inputs.vco2MlMin);
      return Number.isFinite(vo2) && vo2 > 0 ? Math.round((vco2 / vo2) * 100) / 100 : null;
    });
    syncAdapterRegistry.register(mockAdapter);
    serviceReportTemplateRegistry.register(RMR_TEST_TEMPLATE);

    expect(() => validateRegisteredTemplatesAgainstAdapters()).not.toThrow();

    // 1. Dynamic AI Prompt & Envelope Schema derivation
    const prompt = buildStructuredExtractionPrompt(
      RMR_TEST_TEMPLATE.fields,
      RMR_TEST_TEMPLATE.supplementaryExtractionHint
    );
    const envelopeSchema = buildExtractionEnvelopeSchema(RMR_TEST_TEMPLATE.extractionSchema);
    expect(prompt).toContain('vo2MlMin');
    expect(prompt).toContain('indirect calorimetry report');
    expect(
      envelopeSchema.safeParse({
        vo2MlMin: { value: 250, confidence: 'high', sourceSnippet: '250' },
        vco2MlMin: { value: 205, confidence: 'high', sourceSnippet: '205' },
        respiratoryQuotient: { value: null, confidence: 'low', sourceSnippet: null },
        rmrKcal: { value: 1740, confidence: 'high', sourceSnippet: '1740 kcal' },
      }).success
    ).toBe(true);

    // 2. Generic split-screen UI rendering of the custom template without InBody references
    let currentReport: ServiceReportRecord = {
      id: '33333333-3333-4333-8333-333333333333',
      patientId: 'PAT-EXT-1',
      serviceCode: 'SRV-RMR-TEST',
      templateId: 'tpl-rmr-test-v1',
      billingSource: 'direct_clinical',
      invoiceId: null,
      entitlementId: null,
      appointmentId: null,
      documentId: null,
      captureMethod: 'app_ai_ocr',
      status: 'preliminary',
      version: 1,
      extractedData: {
        vo2MlMin: { value: 250, confidence: 'high', sourceSnippet: '250 mL/min' },
        vco2MlMin: { value: 205, confidence: 'medium', sourceSnippet: '205 mL/min' },
        rmrKcal: { value: 1740, confidence: 'high', sourceSnippet: '1740 kcal' },
      },
      verifiedData: null,
      verificationAudit: null,
      syncStatus: {},
      extractionError: null,
      createdBy: 'doc@nutrishift.clinic',
      createdAt: '2026-11-11 10:00:00',
      updatedAt: '2026-11-11 10:00:00',
    };

    const reviewHtml = renderToStaticMarkup(
      React.createElement(DocumentExtractionReview, {
        report: currentReport,
        templateMeta: {
          templateId: RMR_TEST_TEMPLATE.templateId,
          nameAr: RMR_TEST_TEMPLATE.nameAr,
          nameEn: RMR_TEST_TEMPLATE.nameEn,
        },
        fields: RMR_TEST_TEMPLATE.fields,
        documentProxyUrl: null,
        locale: 'en',
        onVerifyAndSync: vi.fn(),
        onAmend: vi.fn(),
        onRetrySyncTarget: vi.fn(),
        onReplaceDocument: vi.fn(),
      })
    );
    expect(reviewHtml).toContain('VO2 Consumption (mL/min)');
    expect(reviewHtml).toContain('Measured RMR (kcal/day)');
    expect(reviewHtml).not.toContain('SRV-INBODY-BASIC');

    // 3. Governance verification computing custom formula & downstream sync adapter dispatch
    const fakeRepo = {
      findById: vi.fn().mockImplementation(async () => currentReport),
      updateVerifiedWithOptimisticLock: vi.fn().mockImplementation(async (input) => {
        currentReport = {
          ...currentReport,
          status: input.status,
          captureMethod: input.captureMethod,
          verifiedData: input.verifiedData,
          verificationAudit: input.verificationAudit,
          syncStatus: input.syncStatus,
          version: currentReport.version + 1,
        };
        return currentReport;
      }),
      updateSyncStatus: vi.fn().mockImplementation(async (_id, syncStatus) => {
        currentReport = { ...currentReport, syncStatus };
      }),
    };

    const verified = await verifyServiceReport(
      {
        reportId: currentReport.id,
        expectedVersion: 1,
        captureMethod: 'app_ai_ocr',
        verifiedValues: { vo2MlMin: 250, vco2MlMin: 205, rmrKcal: 1740 },
      },
      { userId: 'doc-1', email: 'doc@nutrishift.clinic', role: 'dietitian' },
      { repo: fakeRepo as never, writeAudit: vi.fn().mockResolvedValue(undefined) }
    );
    expect(verified.status).toBe('final');
    expect(verified.verifiedData?.respiratoryQuotient).toBe(0.82);

    const synced = await executeProfileSync(
      currentReport.id,
      { email: 'doc@nutrishift.clinic', name: 'Dr. Test', role: 'dietitian' },
      { repo: fakeRepo as never, writeAudit: vi.fn().mockResolvedValue(undefined) }
    );
    expect(synced.syncStatus[RMR_TARGET_ID]?.status).toBe('synced');
    expect(syncSpy).toHaveBeenCalledWith(
      currentReport.id,
      expect.objectContaining({
        measuredRmr: 1740,
        oxygenUptake: 250,
        rq: 0.82,
        _idempotencyKey: `${currentReport.id}:${RMR_TARGET_ID}:2`,
      }),
      expect.objectContaining({ patientId: 'PAT-EXT-1' })
    );
  });

  it('validates INBODY_H40_BASIC_TEMPLATE and OMRON_BF511_TEMPLATE against registered sync adapters and formula invariants', () => {
    ensureServiceReportTemplatesRegistered();
    const h40Template = serviceReportTemplateRegistry.getByTemplateId(
      DIAGNOSTICS_CONFIG.inbody.h40.templateId
    );
    expect(h40Template).toBeDefined();
    expect(h40Template.serviceCode).toBe('SRV-INBODY-H40');
    expect(() => validateTemplateInvariants(h40Template, syncAdapterRegistry)).not.toThrow();

    const omronTemplate = serviceReportTemplateRegistry.getByTemplateId(
      DIAGNOSTICS_CONFIG.inbody.omronBf511.templateId
    );
    expect(omronTemplate).toBeDefined();
    expect(omronTemplate.serviceCode).toBe('SRV-INBODY-OMRON-BF511');
    expect(() => validateTemplateInvariants(omronTemplate, syncAdapterRegistry)).not.toThrow();
  });
});
