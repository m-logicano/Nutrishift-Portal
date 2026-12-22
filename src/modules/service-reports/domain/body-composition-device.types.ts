export type BodyCompositionDeviceModel =
  | 'H30'
  | 'H40'
  | 'OMRON_BF511'
  | 'INBODY_270'
  | 'INBODY_770'
  | 'GENERIC_BIA';

export interface DeviceMetricFieldDef {
  readonly key: string;
  readonly labelEn: string;
  readonly labelAr: string;
  readonly unit?: string;
  readonly dataType: 'decimal' | 'integer' | 'percentage' | 'ratio' | 'string';
  readonly required: boolean;
  readonly isExtended?: boolean;
}

export interface ParsedScanMetrics {
  readonly weightKg: number;
  readonly heightCm?: number | null;
  readonly bmi?: number | null;
  readonly smmKg?: number | null;
  readonly smmPercent?: number | null;
  readonly bfmKg?: number | null;
  readonly ffmKg?: number | null;
  readonly pbf?: number | null;
  readonly visceralFatLevel?: number | null;
  readonly bmrKcal?: number | null;
  readonly whr?: number | null;
  readonly inbodyScore?: number | null;
  readonly tbwLiters?: number | null;
  readonly extendedMetrics?: Record<string, unknown> | null;
}

export type CandidateScanDuplicateStatus =
  | 'available'
  | 'already_imported_same_patient'
  | 'already_imported_other_patient';

export interface CandidateScan {
  readonly externalScanId: string;
  readonly rawTimestamp: string;
  readonly assessedAt: string;
  readonly deviceModel: string;
  readonly metrics: ParsedScanMetrics;
  readonly extendedMetrics?: Record<string, unknown> | null;
  readonly duplicateStatus: CandidateScanDuplicateStatus;
  readonly assignedPatientId?: string | null;
}

export interface BodyCompositionDeviceSpec {
  readonly model: BodyCompositionDeviceModel;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly templateId: string;
  readonly serviceCode: string;
  readonly csvHeaderSignature: readonly string[];
  readonly fields: readonly DeviceMetricFieldDef[];
  readonly parseRow: (rawRow: Record<string, string>) => ParsedScanMetrics;
}

export interface IBodyCompositionDeviceRegistry {
  register(spec: BodyCompositionDeviceSpec): void;
  getDeviceSpec(model: BodyCompositionDeviceModel | string): BodyCompositionDeviceSpec;
  detectDeviceFromHeaders(
    headers: readonly string[],
    sampleRows?: readonly Record<string, string>[]
  ): BodyCompositionDeviceSpec | null;
  listAll(): readonly BodyCompositionDeviceSpec[];
}

export function parseNullableFloat(value: string | undefined | null): number | null {
  if (!value || value.trim() === '' || value.trim() === '-') return null;
  const num = parseFloat(value.trim());
  return Number.isFinite(num) ? num : null;
}

export function parseNullableInt(value: string | undefined | null): number | null {
  const num = parseNullableFloat(value);
  return num !== null ? Math.round(num) : null;
}
