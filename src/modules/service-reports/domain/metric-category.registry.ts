import type React from 'react';
import {
  Dumbbell,
  FileText,
  Flame,
  GitCompare,
  Scale,
  Zap,
} from 'lucide-react';
import type {
  DiagnosticMetricCategoryKey,
  ServiceReportFieldDef,
} from './service-report-template.types';

export interface MetricCategoryStyleMeta {
  readonly key: DiagnosticMetricCategoryKey;
  readonly icon: React.ComponentType<{ className?: string }>;
  readonly cardBorder: string;
  readonly cardBg: string;
  readonly headerBorder: string;
  readonly iconBg: string;
  readonly iconText: string;
  readonly titleText: string;
  readonly subText: string;
  readonly badgeBg: string;
  readonly badgeText: string;
  readonly badgeBorder: string;
  readonly sortOrder: number;
}

export const METRIC_CATEGORY_STYLES: Readonly<Record<DiagnosticMetricCategoryKey, MetricCategoryStyleMeta>> = {
  basic_measurements: {
    key: 'basic_measurements',
    icon: Scale,
    cardBorder: 'border-sky-200/90',
    cardBg: 'bg-sky-50/20',
    headerBorder: 'border-sky-100',
    iconBg: 'bg-sky-100',
    iconText: 'text-sky-800',
    titleText: 'text-sky-950',
    subText: 'text-sky-600/80',
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-800',
    badgeBorder: 'border-sky-200',
    sortOrder: 1,
  },
  muscles_data: {
    key: 'muscles_data',
    icon: Dumbbell,
    cardBorder: 'border-emerald-200/90',
    cardBg: 'bg-emerald-50/25',
    headerBorder: 'border-emerald-100',
    iconBg: 'bg-emerald-100',
    iconText: 'text-emerald-800',
    titleText: 'text-emerald-950',
    subText: 'text-emerald-600/80',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    badgeBorder: 'border-emerald-200',
    sortOrder: 2,
  },
  fats_data: {
    key: 'fats_data',
    icon: Flame,
    cardBorder: 'border-amber-200/90',
    cardBg: 'bg-amber-50/25',
    headerBorder: 'border-amber-100',
    iconBg: 'bg-amber-100',
    iconText: 'text-amber-800',
    titleText: 'text-amber-950',
    subText: 'text-amber-600/80',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-800',
    badgeBorder: 'border-amber-200',
    sortOrder: 3,
  },
  metabolism_score: {
    key: 'metabolism_score',
    icon: Zap,
    cardBorder: 'border-purple-200/90',
    cardBg: 'bg-purple-50/25',
    headerBorder: 'border-purple-100',
    iconBg: 'bg-purple-100',
    iconText: 'text-purple-800',
    titleText: 'text-purple-950',
    subText: 'text-purple-600/80',
    badgeBg: 'bg-purple-50',
    badgeText: 'text-purple-800',
    badgeBorder: 'border-purple-200',
    sortOrder: 4,
  },
  segmental_symmetry: {
    key: 'segmental_symmetry',
    icon: GitCompare,
    cardBorder: 'border-teal-200/90',
    cardBg: 'bg-teal-50/30',
    headerBorder: 'border-teal-100',
    iconBg: 'bg-teal-100',
    iconText: 'text-teal-800',
    titleText: 'text-teal-950',
    subText: 'text-teal-600/80',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-800',
    badgeBorder: 'border-teal-200',
    sortOrder: 5,
  },
  notes_metadata: {
    key: 'notes_metadata',
    icon: FileText,
    cardBorder: 'border-stone-200/90',
    cardBg: 'bg-stone-50/40',
    headerBorder: 'border-stone-100',
    iconBg: 'bg-stone-100',
    iconText: 'text-stone-700',
    titleText: 'text-stone-900',
    subText: 'text-stone-500',
    badgeBg: 'bg-stone-100',
    badgeText: 'text-stone-700',
    badgeBorder: 'border-stone-200',
    sortOrder: 6,
  },
};

const CANONICAL_FIELD_CATEGORIES: Readonly<Record<string, DiagnosticMetricCategoryKey>> = {
  // Basic measurements
  weightKg: 'basic_measurements',
  heightCm: 'basic_measurements',
  bmi: 'basic_measurements',

  // Muscles & Lean
  smmKg: 'muscles_data',
  smmPercent: 'muscles_data',
  softLeanMassKg: 'muscles_data',
  ffmKg: 'muscles_data',
  legMuscleLevel: 'muscles_data',

  // Fats & Distribution (Strict order: bfmKg before pbf)
  bfmKg: 'fats_data',
  pbf: 'fats_data',
  visceralFatLevel: 'fats_data',

  // Metabolism & Score
  bmrKcal: 'metabolism_score',
  inbodyScore: 'metabolism_score',
  tbwLiters: 'metabolism_score',
  whr: 'metabolism_score',

  // Segmental symmetry
  upperLower: 'segmental_symmetry',
  upper: 'segmental_symmetry',
  lower: 'segmental_symmetry',

  // Notes & technical metadata
  notes: 'notes_metadata',
  deviceModel: 'notes_metadata',
  externalScanId: 'notes_metadata',
  extendedMetricsJson: 'notes_metadata',
};

const CANONICAL_FIELD_INTRA_SORT: Readonly<Record<string, number>> = {
  // Basic
  weightKg: 1,
  heightCm: 2,
  bmi: 3,

  // Muscles
  smmKg: 10,
  smmPercent: 11,
  softLeanMassKg: 12,
  ffmKg: 13,
  legMuscleLevel: 14,

  // Fats: bfmKg must come before pbf
  bfmKg: 20,
  pbf: 21,
  visceralFatLevel: 22,

  // Metabolism
  bmrKcal: 30,
  inbodyScore: 31,
  tbwLiters: 32,
  whr: 33,

  // Symmetry
  upperLower: 40,
  upper: 41,
  lower: 42,

  // Notes & metadata
  notes: 50,
  deviceModel: 51,
  externalScanId: 52,
  extendedMetricsJson: 53,
};

const BASIC_PARAMETER_KEYS = new Set([
  'weightKg',
  'heightCm',
  'bmi',
  'bfmKg',
  'pbf',
  'smmKg',
  'visceralFatLevel',
  'inbodyScore',
  'bmrKcal',
]);

/**
 * Resolves the metric category for a field definition, with canonical fallback.
 */
export function resolveMetricCategory(field: ServiceReportFieldDef): DiagnosticMetricCategoryKey {
  if (field.category) return field.category;
  return CANONICAL_FIELD_CATEGORIES[field.key] ?? 'notes_metadata';
}

/**
 * Determines whether a field is considered a high-level "Basic Parameter" for the overview card.
 */
export function isBasicParameter(field: ServiceReportFieldDef): boolean {
  if (typeof field.isBasicParam === 'boolean') {
    return field.isBasicParam;
  }
  return BASIC_PARAMETER_KEYS.has(field.key);
}

export interface CategorizedFieldsGroup {
  readonly category: DiagnosticMetricCategoryKey;
  readonly style: MetricCategoryStyleMeta;
  readonly fields: readonly ServiceReportFieldDef[];
}

/**
 * Groups and sorts fields by clinical category and strict clinical intra-sort order
 * (e.g., ensuring bfmKg comes before pbf).
 */
export function groupAndSortFieldsByCategory(
  fields: readonly ServiceReportFieldDef[]
): CategorizedFieldsGroup[] {
  const buckets: Record<DiagnosticMetricCategoryKey, ServiceReportFieldDef[]> = {
    basic_measurements: [],
    muscles_data: [],
    fats_data: [],
    metabolism_score: [],
    segmental_symmetry: [],
    notes_metadata: [],
  };

  for (const field of fields) {
    const cat = resolveMetricCategory(field);
    buckets[cat].push(field);
  }

  // Sort fields inside each category
  for (const cat of Object.keys(buckets) as DiagnosticMetricCategoryKey[]) {
    buckets[cat].sort((a, b) => {
      const orderA = CANONICAL_FIELD_INTRA_SORT[a.key] ?? 999;
      const orderB = CANONICAL_FIELD_INTRA_SORT[b.key] ?? 999;
      return orderA - orderB;
    });
  }

  const categoryOrder: DiagnosticMetricCategoryKey[] = [
    'basic_measurements',
    'muscles_data',
    'fats_data',
    'metabolism_score',
    'segmental_symmetry',
    'notes_metadata',
  ];

  return categoryOrder
    .filter((cat) => buckets[cat].length > 0)
    .map((cat) => ({
      category: cat,
      style: METRIC_CATEGORY_STYLES[cat],
      fields: buckets[cat],
    }));
}
