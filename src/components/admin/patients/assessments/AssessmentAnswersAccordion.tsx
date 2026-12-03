'use client';

import React from 'react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { DynamicFormSchemaRenderer } from '@/components/admin/assessments/dynamic';
import type { AssessmentFormDefinition } from '@/modules/assessments/domain/assessment.types';
import { extractFieldIconsFromSchema } from '@/modules/assessments/domain/field-icons';
import type { EnrichedAssessmentEntry } from './assessment-view-helpers';

export interface AssessmentAnswersAccordionProps {
  readonly entry: EnrichedAssessmentEntry;
  readonly formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>;
  readonly locale?: AdminUiLocale;
}

/**
 * Shared expandable answer summary renderer reused across Timeline and Cards views.
 */
export function AssessmentAnswersAccordion({
  entry,
  formCatalog,
  locale = 'ar',
}: AssessmentAnswersAccordionProps): React.ReactElement {
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const hasSections = Boolean(entry.sections && Object.keys(entry.sections).length > 0);
  const schema = formCatalog?.[entry.formId]?.formSchema;

  return (
    <div className="pt-3 border-t border-slate-100 space-y-2.5 text-xs">
      <h4 className="font-bold text-slate-800">{copy.peekDialog.answersSummary}</h4>
      {hasSections ? (
        <DynamicFormSchemaRenderer
          sections={schema?.sections ?? []}
          analysisConfig={schema?.analysisConfig ?? null}
          allSectionsData={entry.sections}
          rawUnmappedQuestions={entry.rawUnmappedQuestions}
          vitals={entry.vitals as never}
          submittedIdentity={{
            patientName: entry.patientNameSubmitted,
            patientPhone: entry.patientPhoneSubmitted,
            patientEmail: entry.patientEmailSubmitted,
          }}
          locale={locale}
          fieldIcons={extractFieldIconsFromSchema(schema)}
          density="compact"
        />
      ) : (
        <div className="text-slate-500 text-xs italic">{copy.peekDialog.noAnswers}</div>
      )}
    </div>
  );
}
