import type { AdminUiLocale } from '@/config/locale';
import {
  formatInBodyDisplayValue,
  formatInBodyMetricValue,
  formatSymmetryCode,
  resolveMetricGroupCopy,
  SYMMETRY_FIELD_KEYS,
} from '@/lib/diagnostics/inbody-display';
import type { PatientInBodyAssessmentRecord } from '@/modules/service-reports/domain/service-report.types';
import type {
  ServiceReportFieldDef,
  ServiceReportTemplate,
} from '@/modules/service-reports/domain/service-report-template.types';
import { INBODY_H30_BASIC_TEMPLATE } from '@/modules/service-reports/templates/inbody-h30-basic.template';
import { INBODY_H40_BASIC_TEMPLATE } from '@/modules/service-reports/templates/inbody-h40-basic.template';
import { OMRON_BF511_TEMPLATE } from '@/modules/service-reports/templates/omron-bf511.template';

export {
  formatInBodyDisplayValue,
  formatInBodyMetricValue,
  formatSymmetryCode,
  resolveMetricGroupCopy,
  SYMMETRY_FIELD_KEYS,
};

export interface InBodyDisplayModel {
  readonly templateTitle: string;
  readonly fields: readonly ServiceReportFieldDef[];
  readonly values: Readonly<Record<string, unknown>>;
  readonly notes: string | null;
}

export interface ViewModalVisibility {
  readonly showViewDialog: boolean;
  readonly showPrintDialog: boolean;
}

const H40_EXTENDED_KEYS: readonly string[] = [
  'softLeanMassKg',
  'legMuscleLevel',
  'upperLower',
  'upper',
  'lower',
];

const SMM_PERCENT_FIELD: ServiceReportFieldDef = {
  key: 'smmPercent',
  labelEn: 'SMM %',
  labelAr: 'نسبة العضلات %',
  dataType: 'percentage',
  unit: '%',
  required: false,
  aiExtractable: false,
};

/**
 * Ensures View Dialog and Print Dialog are mutually exclusive portals so `@media print`
 * never captures the outer View Dialog or backdrop overlay in `document.body`.
 */
export function resolveViewModalVisibility(state: {
  readonly isOpen: boolean;
  readonly isPrintOpen: boolean;
}): ViewModalVisibility {
  if (!state.isOpen) {
    return { showViewDialog: false, showPrintDialog: false };
  }
  return {
    showViewDialog: !state.isPrintOpen,
    showPrintDialog: state.isPrintOpen,
  };
}

/**
 * Selects the matching clinical template (Omron BF511 vs H40 vs H30) from the assessment's
 * device model or presence of H40 extended segmental metrics.
 */
export function resolveAssessmentTemplate(
  assessment: PatientInBodyAssessmentRecord
): ServiceReportTemplate {
  const model = assessment.deviceModel.trim().toUpperCase();
  if (model === 'OMRON_BF511') {
    return OMRON_BF511_TEMPLATE;
  }
  if (model === 'H40') {
    return INBODY_H40_BASIC_TEMPLATE;
  }
  const ext = assessment.extendedMetricsJson;
  if (ext && H40_EXTENDED_KEYS.some((key) => ext[key] !== undefined && ext[key] !== null)) {
    return INBODY_H40_BASIC_TEMPLATE;
  }
  return INBODY_H30_BASIC_TEMPLATE;
}

function buildCoreMetricValues(
  assessment: PatientInBodyAssessmentRecord
): Record<string, unknown> {
  return {
    weightKg: assessment.weightKg,
    heightCm: assessment.heightCm,
    bmi: assessment.bmi,
    smmKg: assessment.smmKg,
    bfmKg: assessment.bfmKg,
    ffmKg: assessment.ffmKg,
    pbf: assessment.pbf,
    visceralFatLevel: assessment.visceralFatLevel,
    bmrKcal: assessment.bmrKcal,
    whr: assessment.whr,
    inbodyScore: assessment.inbodyScore,
    tbwLiters: assessment.tbwLiters,
  };
}

function deriveSmmPercent(weightKg: number, smmKg: number | null): number | null {
  if (weightKg <= 0 || smmKg === null) {
    return null;
  }
  return Math.round((smmKg / weightKg) * 1000) / 10;
}

function extractClinicalNotes(ext: Record<string, unknown> | null): string | null {
  const rawNotes = ext?.notes;
  if (typeof rawNotes !== 'string') {
    return null;
  }
  const trimmed = rawNotes.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Builds the read-only display model for a verified PatientInBodyAssessmentRecord,
 * merging extended metrics, deriving SMM%, and stripping raw JSON metadata blobs.
 */
export function buildInBodyDisplayModel(
  assessment: PatientInBodyAssessmentRecord,
  locale: AdminUiLocale
): InBodyDisplayModel {
  const template = resolveAssessmentTemplate(assessment);
  const ext = assessment.extendedMetricsJson ?? {};
  const values: Record<string, unknown> = {
    ...ext,
    ...buildCoreMetricValues(assessment),
  };
  delete values.extendedMetricsJson;

  if (values.smmPercent === undefined || values.smmPercent === null) {
    const derived = deriveSmmPercent(assessment.weightKg, assessment.smmKg);
    if (derived !== null) {
      values.smmPercent = derived;
    }
  }

  const hasSmmPercent = values.smmPercent !== undefined && values.smmPercent !== null;
  const hasField = template.fields.some((f) => f.key === 'smmPercent');
  const fields =
    hasSmmPercent && !hasField ? [...template.fields, SMM_PERCENT_FIELD] : template.fields;

  return {
    templateTitle: locale === 'en' ? template.nameEn : template.nameAr,
    fields,
    values,
    notes: extractClinicalNotes(assessment.extendedMetricsJson),
  };
}
