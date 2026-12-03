'use client';

import React from 'react';
import type { AdminUiLocale } from '@/config/locale';
import type { AssessmentFormDefinition } from '@/modules/assessments/domain/assessment.types';
import { AssessmentEntryCard } from './AssessmentEntryCard';
import type { EnrichedAssessmentEntry } from './assessment-view-helpers';

export interface PatientAssessmentsCardsViewProps {
  readonly assessments: readonly EnrichedAssessmentEntry[];
  readonly formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>;
  readonly locale?: AdminUiLocale;
  readonly onArchiveToggle?: (entry: EnrichedAssessmentEntry) => void;
  readonly isPending?: boolean;
  readonly initialExpandedAll?: boolean;
}

/**
 * Mode 1: Assessments Cards View
 * Renders each assessment card collapsed by default with header-row summary/responses tabs
 * and side-by-side collective challenges & suggested actions.
 */
export function PatientAssessmentsCardsView({
  assessments,
  formCatalog,
  locale = 'ar',
  onArchiveToggle,
  isPending = false,
  initialExpandedAll = false,
}: PatientAssessmentsCardsViewProps): React.ReactElement {
  return (
    <div className="space-y-4">
      {assessments.map((entry) => (
        <AssessmentEntryCard
          key={entry.id}
          entry={entry}
          formCatalog={formCatalog}
          locale={locale}
          onArchiveToggle={onArchiveToggle}
          isPending={isPending}
          showLeadingIcon
          showDateInHeader
          initialCollapsed={!initialExpandedAll}
        />
      ))}
    </div>
  );
}
