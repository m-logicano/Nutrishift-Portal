export type BodyCompositionDeviceModel = 'H30' | 'H40' | 'INBODY_270' | 'INBODY_770' | 'GENERIC_BIA';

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
  detectDeviceFromHeaders(headers: readonly string[]): BodyCompositionDeviceSpec | null;
  listAll(): readonly BodyCompositionDeviceSpec[];
}
