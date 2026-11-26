'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ASSESSMENT_CONFIG, resolveAssessmentSectionTone } from '@/config/assessments';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type {
  AssessmentAiMeta,
  AssessmentVitals,
  InternalFormSection,
  RawUnmappedQuestion,
} from '@/modules/assessments/domain/assessment.types';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { FieldIcon } from '../FieldIcon';
import { DynamicFormFieldItem, formatFieldDisplayValue } from './DynamicFormFieldItem';
import { resolveFieldValueWithMeta, type SubmittedIdentityFallback } from './resolve-field-value';
import {
  extractDoctorSectionNote,
  resolveSectionAiAnalysis,
} from './resolve-section-ai-analysis';
import { SectionAnalysisColumn, type FieldRefInfo } from './SectionAnalysisColumn';

export interface DynamicFormSectionCardProps {
  readonly section: InternalFormSection;
  readonly sectionIndex?: number;
  readonly allSectionsData: Record<string, unknown>;
  readonly rawUnmappedQuestions?: readonly RawUnmappedQuestion[];
  readonly vitals?: AssessmentVitals | null;
  readonly submittedIdentity?: SubmittedIdentityFallback | null;
  readonly locale?: AdminUiLocale;
  readonly fieldIcons?: Record<string, string>;
  readonly assessmentId?: string;
  readonly version?: number;
  readonly canEditDoctorNotes?: boolean;
  readonly aiMeta?: AssessmentAiMeta | null;
  readonly defaultOpen?: boolean;
}

export function DynamicFormSectionCard({
  section,
  sectionIndex = 0,
  allSectionsData,
  rawUnmappedQuestions,
  vitals,
  submittedIdentity,
  locale = 'ar',
  fieldIcons,
  assessmentId,
  version,
  canEditDoctorNotes = true,
  aiMeta,
  defaultOpen = true,
}: DynamicFormSectionCardProps): React.ReactElement {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const isEn = locale === 'en';
  const copy = isEn ? assessmentsCopyEn : assessmentsCopyAr;
  const title = isEn ? section.titleEn || section.titleAr : section.titleAr || section.titleEn;
  const description = isEn
    ? section.descriptionEn || section.descriptionAr
    : section.descriptionAr || section.descriptionEn;

  const sectionIcon = (section as { icon?: string }).icon || section.fields[0]?.icon;
  const toneKey = resolveAssessmentSectionTone(section.id, sectionIndex);
  const toneStyles = ASSESSMENT_CONFIG.sectionTones.palette[toneKey];
  const aiAnalysis = resolveSectionAiAnalysis(section.id, section.fields, allSectionsData, vitals);
  const initialDoctorNote = extractDoctorSectionNote(section.id, allSectionsData);

  const resolvedFields = section.fields.map((field, idx) => {
    const resolved = resolveFieldValueWithMeta(
      field,
      section.id,
      allSectionsData,
      rawUnmappedQuestions,
      { vitals, submittedIdentity }
    );
    const label = isEn ? field.labelEn || field.labelAr : field.labelAr || field.labelEn;
    const { display } = formatFieldDisplayValue(resolved.value, field, locale);
    return {
      field,
      fieldNumber: idx + 1,
      resolved,
      label,
      valueDisplay: display,
    };
  });

  const fieldRefMap: Record<string, FieldRefInfo> = {};
  for (const item of resolvedFields) {
    fieldRefMap[item.field.id] = {
      number: item.fieldNumber,
      label: item.label,
      valueDisplay: item.valueDisplay,
    };
  }

  return (
    <Card className="border-slate-200/90 shadow-2xs rounded-2xl bg-white overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={
          isOpen
            ? `${copy.review.accordionCollapse}: ${title}`
            : `${copy.review.accordionExpand}: ${title}`
        }
        className={`w-full text-start px-5 py-3.5 border-b transition-colors flex items-center justify-between gap-3 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1C3B2B]/30 ${
          toneStyles.headerBg
        } ${isOpen ? '' : 'border-b-0'}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shadow-2xs shrink-0 ${toneStyles.iconWrap}`}
          >
            <FieldIcon name={sectionIcon} className="w-5 h-5" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <CardTitle className={`text-base md:text-lg font-extrabold truncate ${toneStyles.titleColor}`}>
              {title}
            </CardTitle>
            {description && (
              <p className={`text-[13px] font-medium leading-relaxed truncate ${toneStyles.subtitleColor}`}>
                {description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`text-xs font-bold bg-white/90 border border-white shadow-2xs px-2.5 py-1 rounded-lg ${toneStyles.titleColor}`}
          >
            {copy.review.fieldsCount(section.fields.length)}
          </span>
          <span
            className={`w-7 h-7 rounded-lg bg-white/80 border border-white flex items-center justify-center transition-transform duration-200 ${
              toneStyles.chevronColor
            } ${isOpen ? 'rotate-180' : 'rotate-0'}`}
          >
            <ChevronDown className="w-4 h-4" />
          </span>
        </div>
      </button>

      {isOpen && (
        <CardContent className="p-0 flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-3 items-stretch">
            <div className="lg:col-span-2 min-w-0 p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {resolvedFields.map(({ field, fieldNumber, resolved }) => {
                  const iconOverride = fieldIcons?.[field.id] || field.icon;

                  return (
                    <DynamicFormFieldItem
                      key={field.id}
                      field={field}
                      value={resolved.value}
                      fieldNumber={fieldNumber}
                      matchedQuestionName={resolved.matchedQuestionName}
                      locale={locale}
                      iconName={iconOverride}
                    />
                  );
                })}
              </div>
            </div>

            <aside
              aria-label={`${title} - ${copy.review.aiAnalysisTitle}`}
              className="lg:col-span-1 min-w-0 border-t lg:border-t-0 lg:border-s border-slate-200/90 bg-slate-50/20 flex flex-col"
            >
              <SectionAnalysisColumn
                sectionId={section.id}
                assessmentId={assessmentId}
                version={version}
                canEditDoctorNotes={canEditDoctorNotes}
                aiAnalysis={aiAnalysis}
                initialDoctorNote={initialDoctorNote}
                aiMeta={aiMeta}
                fieldRefMap={fieldRefMap}
                locale={locale}
              />
            </aside>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
