import { describe, expect, it } from 'vitest';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { PatientInBodyAssessmentRecord } from '@/modules/service-reports/domain/service-report.types';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import {
  buildInBodyDisplayModel,
  formatInBodyDisplayValue,
  resolveAssessmentTemplate,
  resolveMetricGroupCopy,
  resolveViewModalVisibility,
} from '../inbody-report-display';

function makeAssessment(
  overrides: Partial<PatientInBodyAssessmentRecord> = {}
): PatientInBodyAssessmentRecord {
  return {
    id: 'inbody-1',
    patientId: 'PAT-100',
    serviceReportId: '11111111-1111-4111-8111-111111111111',
    documentId: null,
    assessedAt: '2026-11-20 10:30:00',
    weightKg: 80,
    heightCm: 175,
    bmi: 26.1,
    smmKg: 32,
    bfmKg: 20,
    ffmKg: 60,
    pbf: 25,
    visceralFatLevel: 8,
    bmrKcal: 1650,
    whr: 0.88,
    inbodyScore: 76,
    tbwLiters: 44,
    captureMethod: 'device_file_import',
    deviceModel: 'H30',
    externalScanId: null,
    extendedMetricsJson: null,
    isPinned: false,
    pinnedAt: null,
    pinnedBy: null,
    verifiedBy: 'doc@nutrishift.clinic',
    createdAt: '2026-11-20 10:35:00',
    updatedAt: '2026-11-20 10:35:00',
    ...overrides,
  };
}

describe('inbody-report-display helpers', () => {
  it('selects OMRON_BF511 template for OMRON_BF511, H40 template for H40 or extended H40 metrics, otherwise H30', () => {
    const omron = resolveAssessmentTemplate(makeAssessment({ deviceModel: 'OMRON_BF511' }));
    expect(omron.templateId).toBe(DIAGNOSTICS_CONFIG.inbody.omronBf511.templateId);

    const h30 = resolveAssessmentTemplate(makeAssessment({ deviceModel: 'H30' }));
    expect(h30.templateId).toBe(DIAGNOSTICS_CONFIG.inbody.defaultTemplateId);

    const h40ByModel = resolveAssessmentTemplate(makeAssessment({ deviceModel: 'H40' }));
    expect(h40ByModel.templateId).toBe(DIAGNOSTICS_CONFIG.inbody.h40.templateId);

    const h40ByExtended = resolveAssessmentTemplate(
      makeAssessment({
        deviceModel: 'Custom',
        extendedMetricsJson: { softLeanMassKg: 56.2 },
      })
    );
    expect(h40ByExtended.templateId).toBe(DIAGNOSTICS_CONFIG.inbody.h40.templateId);
  });

  it('merges core and extended metrics, derives smmPercent, excludes extendedMetricsJson blob, and extracts notes', () => {
    const model = buildInBodyDisplayModel(
      makeAssessment({
        deviceModel: 'H40',
        weightKg: 80,
        smmKg: 32,
        extendedMetricsJson: {
          softLeanMassKg: 56.4,
          legMuscleLevel: 8,
          upperLower: 0,
          notes: 'Hydrated pre-scan',
        },
      }),
      'en'
    );

    expect(model.templateTitle).toBe(DIAGNOSTICS_CONFIG.inbody.h40.nameEn);
    expect(model.values.weightKg).toBe(80);
    expect(model.values.softLeanMassKg).toBe(56.4);
    expect(model.values.upperLower).toBe(0);
    expect(model.values.smmPercent).toBe(40);
    expect(model.values).not.toHaveProperty('extendedMetricsJson');
    expect(model.notes).toBe('Hydrated pre-scan');
  });

  it('formats symmetry code 0 cleanly instead of treating 0 as empty, and renders dash for null', () => {
    const enCopy = getDiagnosticsCopy('en');
    const arCopy = getDiagnosticsCopy('ar');

    const upperLowerField: ServiceReportFieldDef = {
      key: 'upperLower',
      labelEn: 'Upper-Lower Balance',
      labelAr: 'توازن الجزء العلوي والسفلي',
      dataType: 'integer',
      required: false,
      aiExtractable: true,
    };
    const upperField: ServiceReportFieldDef = {
      key: 'upper',
      labelEn: 'Upper Balance',
      labelAr: 'توازن الجزء العلوي',
      dataType: 'integer',
      required: false,
      aiExtractable: true,
    };
    const weightField: ServiceReportFieldDef = {
      key: 'weightKg',
      labelEn: 'Weight',
      labelAr: 'الوزن',
      dataType: 'decimal',
      unit: 'kg',
      required: true,
      aiExtractable: true,
    };

    expect(formatInBodyDisplayValue(upperLowerField, 0, enCopy)).toBe('Balanced (Normal)');
    expect(formatInBodyDisplayValue(upperLowerField, 0, arCopy)).toBe('متوازن (طبيعي)');
    expect(formatInBodyDisplayValue(upperLowerField, 2, enCopy)).toBe('Lower Developed');
    expect(formatInBodyDisplayValue(upperField, 0, enCopy)).toBe('Balanced');
    expect(formatInBodyDisplayValue(upperField, 0, arCopy)).toBe('متناسق');
    expect(formatInBodyDisplayValue(upperField, 1, enCopy)).toBe('Imbalanced');
    expect(formatInBodyDisplayValue(upperField, '   ', enCopy)).toBe('—');
    expect(formatInBodyDisplayValue(upperField, false, enCopy)).toBe('—');
    expect(formatInBodyDisplayValue(weightField, 78.4, enCopy)).toBe('78.4');
    expect(formatInBodyDisplayValue(weightField, null, enCopy)).toBe('—');
    expect(formatInBodyDisplayValue(weightField, undefined, enCopy)).toBe('—');
    expect(formatInBodyDisplayValue(weightField, { nested: 1 }, enCopy)).toBe('—');
  });

  it('mutually excludes View Dialog and Print Dialog so print mode never leaves outer modal backdrop in DOM', () => {
    expect(resolveViewModalVisibility({ isOpen: false, isPrintOpen: true })).toEqual({
      showViewDialog: false,
      showPrintDialog: false,
    });
    expect(resolveViewModalVisibility({ isOpen: true, isPrintOpen: false })).toEqual({
      showViewDialog: true,
      showPrintDialog: false,
    });
    expect(resolveViewModalVisibility({ isOpen: true, isPrintOpen: true })).toEqual({
      showViewDialog: false,
      showPrintDialog: true,
    });
  });

  it('resolves localized group title and subtitle for every category', () => {
    const groupsCopy = getDiagnosticsCopy('en').patientInBody.groups;
    const muscles = resolveMetricGroupCopy('muscles_data', groupsCopy);
    expect(muscles.title).toBe(groupsCopy.musclesData);
    expect(muscles.subtitle).toBe(groupsCopy.musclesDataSub);
  });
});
