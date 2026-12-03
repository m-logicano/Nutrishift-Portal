'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type {
  AssessmentFormDefinition,
  PatientAssessmentLedgerEntry,
} from '@/modules/assessments/domain/assessment.types';
import {
  extractCollectiveAssessmentGuidance,
  type CollectiveGuidanceItem,
} from './assessment-view-helpers';

const COLUMN_VARIANTS = {
  cons: {
    container: 'border-rose-200/80 bg-rose-50/40',
    headerText: 'text-rose-900',
    countBadge: 'bg-rose-100 text-rose-800 border-rose-200',
    bullet: 'bg-rose-500',
    sectionPill: 'border-rose-200/80 bg-white text-rose-700',
  },
  suggestedActions: {
    container: 'border-[#1C3B2B]/15 bg-emerald-50/40',
    headerText: 'text-[#1C3B2B]',
    countBadge: 'bg-[#1C3B2B]/10 text-[#1C3B2B] border-[#1C3B2B]/20',
    bullet: 'bg-[#1C3B2B]',
    sectionPill: 'border-[#1C3B2B]/15 bg-white text-[#1C3B2B]',
  },
} as const;

interface GuidanceItemsListProps {
  readonly variant: keyof typeof COLUMN_VARIANTS;
  readonly items: readonly CollectiveGuidanceItem[];
  readonly emptyMessage: string;
}

function GuidanceItemsList({
  variant,
  items,
  emptyMessage,
}: GuidanceItemsListProps): React.ReactElement {
  const styles = COLUMN_VARIANTS[variant];
  if (items.length === 0) {
    return (
      <p className="text-[11px] font-medium text-slate-500 leading-relaxed">{emptyMessage}</p>
    );
  }
  return (
    <ul className="space-y-1.5 w-full">
      {items.map((item, idx) => (
        <li
          key={`${variant}-${idx}`}
          className="flex items-start gap-2 text-xs font-medium text-slate-800 leading-relaxed"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${styles.bullet}`}
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
            {item.sectionTitle && (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${styles.sectionPill}`}
              >
                {item.sectionTitle}
              </span>
            )}
            <span className="break-words">{item.text}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

interface GuidanceColumnBlockProps {
  readonly variant: keyof typeof COLUMN_VARIANTS;
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly countLabel: string;
  readonly items: readonly CollectiveGuidanceItem[];
  readonly emptyMessage: string;
}

function GuidanceColumnBlock({
  variant,
  icon,
  title,
  countLabel,
  items,
  emptyMessage,
}: GuidanceColumnBlockProps): React.ReactElement {
  const styles = COLUMN_VARIANTS[variant];
  return (
    <section
      className={`w-full rounded-xl border p-3 ${styles.container}`}
      aria-label={title}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className={`flex items-center gap-1.5 text-xs font-extrabold ${styles.headerText}`}>
          {icon}
          <span>{title}</span>
        </div>
        {items.length > 0 && (
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${styles.countBadge}`}
          >
            {countLabel}
          </span>
        )}
      </div>
      <GuidanceItemsList variant={variant} items={items} emptyMessage={emptyMessage} />
    </section>
  );
}

export interface AssessmentCollectiveColumnsProps {
  readonly entry: PatientAssessmentLedgerEntry;
  readonly formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>;
  readonly locale?: AdminUiLocale;
}

/**
 * Displays collective Challenges/Cons and Suggested Actions gathered across all form sections,
 * each rendered as a dedicated full-width column block inside submitted assessment cards.
 */
export function AssessmentCollectiveColumns({
  entry,
  formCatalog,
  locale = 'ar',
}: AssessmentCollectiveColumnsProps): React.ReactElement {
  const copy = (locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr).collectiveSummary;
  const guidance = extractCollectiveAssessmentGuidance(entry, locale, formCatalog);

  return (
    <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3">
      <GuidanceColumnBlock
        variant="cons"
        icon={<AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
        title={copy.consTitle}
        countLabel={copy.itemsCountLabel(guidance.cons.length)}
        items={guidance.cons}
        emptyMessage={
          guidance.hasClinicalAnalysis ? copy.noConsRecorded : copy.pendingAnalysisHint
        }
      />
      <GuidanceColumnBlock
        variant="suggestedActions"
        icon={<CheckCircle2 className="w-3.5 h-3.5 text-[#1C3B2B] shrink-0" />}
        title={copy.suggestedActionsTitle}
        countLabel={copy.itemsCountLabel(guidance.suggestedActions.length)}
        items={guidance.suggestedActions}
        emptyMessage={
          guidance.hasClinicalAnalysis ? copy.noActionsRecorded : copy.pendingAnalysisHint
        }
      />
    </div>
  );
}
