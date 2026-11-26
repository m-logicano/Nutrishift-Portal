import React from 'react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type {
  AssessmentVitals,
  InternalFormField,
  InternalFormSection,
  RawUnmappedQuestion,
} from '@/modules/assessments/domain/assessment.types';
import { DynamicFormSectionCard } from './DynamicFormSectionCard';
import { normalizeUnicodeKey, type SubmittedIdentityFallback } from './resolve-field-value';
import { extractAssessmentAiMeta } from './resolve-section-ai-analysis';

export interface DynamicFormSchemaRendererProps {
  readonly sections: readonly InternalFormSection[];
  readonly allSectionsData: Record<string, unknown>;
  readonly rawUnmappedQuestions?: readonly RawUnmappedQuestion[];
  readonly vitals?: AssessmentVitals | null;
  readonly submittedIdentity?: SubmittedIdentityFallback | null;
  readonly locale?: AdminUiLocale;
  readonly fieldIcons?: Record<string, string>;
  readonly assessmentId?: string;
  readonly version?: number;
  readonly canEditDoctorNotes?: boolean;
}

const ALWAYS_EXCLUDED_SECTIONS = new Set([
  'foodrecallanalysis',
  'chiefcomplaints',
  'rawsanitizationrepairs',
  'vitals',
  'sectionaianalysis',
  'doctorsectionnotes',
  'aianalysismeta',
]);

const WRAPPER_SECTIONS = new Set([
  'internalanswers',
  'genericqa',
  'generalquestions',
]);

function hasNonEmptyFields(obj: unknown): obj is Record<string, unknown> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  return Object.values(obj as Record<string, unknown>).some(
    (v) =>
      v !== undefined &&
      v !== null &&
      !(typeof v === 'string' && v.trim() === '') &&
      !(Array.isArray(v) && v.length === 0)
  );
}

function humanizeKey(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildExtraRecordedSections(
  schemaSections: readonly InternalFormSection[],
  allSectionsData: Record<string, unknown>,
  locale: AdminUiLocale
): InternalFormSection[] {
  const coveredSectionKeys = new Set(schemaSections.map((s) => normalizeUnicodeKey(s.id)));
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;

  const extraSections: InternalFormSection[] = [];
  for (const [rawKey, rawVal] of Object.entries(allSectionsData)) {
    const normKey = normalizeUnicodeKey(rawKey);
    if (
      !normKey ||
      coveredSectionKeys.has(normKey) ||
      ALWAYS_EXCLUDED_SECTIONS.has(normKey) ||
      (schemaSections.length > 0 && WRAPPER_SECTIONS.has(normKey))
    ) {
      continue;
    }
    if (!hasNonEmptyFields(rawVal)) continue;

    const fields: InternalFormField[] = Object.entries(rawVal)
      .filter(([, val]) => val !== undefined && val !== null && val !== '')
      .map(([fieldKey, val]) => ({
        id: fieldKey,
        labelAr: humanizeKey(fieldKey),
        labelEn: humanizeKey(fieldKey),
        type: typeof val === 'number' ? 'number' : 'text',
        required: false,
      }));

    if (fields.length > 0) {
      extraSections.push({
        id: rawKey,
        titleAr: `${humanizeKey(rawKey)} (${copy.review.extraRecordedSectionsTitle})`,
        titleEn: humanizeKey(rawKey),
        fields,
      });
    }
  }

  return extraSections;
}

export function DynamicFormSchemaRenderer({
  sections,
  allSectionsData,
  rawUnmappedQuestions,
  vitals,
  submittedIdentity,
  locale = 'ar',
  fieldIcons,
  assessmentId,
  version,
  canEditDoctorNotes = true,
}: DynamicFormSchemaRendererProps): React.ReactElement {
  const extraSections = buildExtraRecordedSections(sections, allSectionsData, locale);
  const combinedSections = [...sections, ...extraSections];
  const aiMeta = extractAssessmentAiMeta(allSectionsData);

  if (combinedSections.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-400 bg-white border border-dashed border-slate-200 rounded-2xl">
        {locale === 'en'
          ? 'No structured sections defined in form schema.'
          : 'لا توجد أقسام محددة في مخطط النموذج.'}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      {combinedSections.map((section, idx) => (
        <DynamicFormSectionCard
          key={section.id}
          section={section}
          sectionIndex={idx}
          allSectionsData={allSectionsData}
          rawUnmappedQuestions={rawUnmappedQuestions}
          vitals={vitals}
          submittedIdentity={submittedIdentity}
          locale={locale}
          fieldIcons={fieldIcons}
          assessmentId={assessmentId}
          version={version}
          canEditDoctorNotes={canEditDoctorNotes}
          aiMeta={aiMeta}
        />
      ))}
    </div>
  );
}
