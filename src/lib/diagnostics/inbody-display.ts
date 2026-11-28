import type { DiagnosticsCopy } from '@/copy/diagnostics.en';
import type {
  DiagnosticMetricCategoryKey,
  ServiceReportFieldDef,
} from '@/modules/service-reports/domain/service-report-template.types';

export const SYMMETRY_FIELD_KEYS = new Set<string>(['upperLower', 'upper', 'lower']);

/**
 * Formats integer symmetry classification codes (0..3 for upperLower, 0..1 for upper/lower)
 * without coercing whitespace strings, booleans, or arrays to 0/1.
 */
export function formatSymmetryCode(
  key: string,
  rawValue: unknown,
  symCopy: DiagnosticsCopy['patientInBody']['symmetryOptions']
): string | null {
  if (typeof rawValue !== 'number' && typeof rawValue !== 'string') {
    return null;
  }
  if (typeof rawValue === 'string' && rawValue.trim().length === 0) {
    return null;
  }
  const code = typeof rawValue === 'number' ? rawValue : Number(rawValue.trim());
  if (!Number.isInteger(code)) {
    return null;
  }
  if (key === 'upperLower') {
    const map: Readonly<Record<number, string>> = {
      0: symCopy.upperLower.balanced,
      1: symCopy.upperLower.upperDeveloped,
      2: symCopy.upperLower.lowerDeveloped,
      3: symCopy.upperLower.imbalanced,
    };
    return map[code] ?? null;
  }
  const segMap: Readonly<Record<number, string>> = {
    0: symCopy.segmental.balanced,
    1: symCopy.segmental.imbalanced,
  };
  return segMap[code] ?? null;
}

/**
 * Formats a metric value for read-only/print display, protecting symmetry 0 codes
 * and avoiding raw `[object Object]` or empty whitespace strings.
 */
export function formatInBodyMetricValue(
  key: string,
  rawValue: unknown,
  copy: DiagnosticsCopy,
  emptyPlaceholder = copy.patientInBody.viewModal.notRecorded
): string {
  if (rawValue === null || rawValue === undefined) {
    return emptyPlaceholder;
  }
  if (typeof rawValue === 'string' && rawValue.trim().length === 0) {
    return emptyPlaceholder;
  }
  if (typeof rawValue === 'object' || typeof rawValue === 'boolean') {
    return emptyPlaceholder;
  }
  if (SYMMETRY_FIELD_KEYS.has(key)) {
    const mapped = formatSymmetryCode(key, rawValue, copy.patientInBody.symmetryOptions);
    if (mapped) {
      return mapped;
    }
  }
  return String(rawValue);
}

/**
 * Resolves the localized group title and bilingual subtitle for a metric category.
 */
export function resolveMetricGroupCopy(
  category: DiagnosticMetricCategoryKey,
  groupsCopy: DiagnosticsCopy['patientInBody']['groups']
): { readonly title: string; readonly subtitle: string } {
  const map: Readonly<
    Record<DiagnosticMetricCategoryKey, { readonly title: string; readonly subtitle: string }>
  > = {
    basic_measurements: { title: groupsCopy.measurements, subtitle: groupsCopy.measurementsSub },
    muscles_data: { title: groupsCopy.musclesData, subtitle: groupsCopy.musclesDataSub },
    fats_data: { title: groupsCopy.fatsData, subtitle: groupsCopy.fatsDataSub },
    metabolism_score: {
      title: groupsCopy.metabolismAndScore,
      subtitle: groupsCopy.metabolismAndScoreSub,
    },
    segmental_symmetry: {
      title: groupsCopy.symmetryAnalysis,
      subtitle: groupsCopy.symmetryAnalysisSub,
    },
    notes_metadata: { title: groupsCopy.notesMetadata, subtitle: groupsCopy.notesMetadataSub },
  };
  return map[category];
}

export function formatInBodyDisplayValue(
  field: ServiceReportFieldDef,
  rawValue: unknown,
  copy: DiagnosticsCopy
): string {
  return formatInBodyMetricValue(field.key, rawValue, copy);
}
