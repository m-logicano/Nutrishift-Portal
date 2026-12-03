'use client';

import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronsDown,
  ChevronsUp,
  ChevronUp,
} from 'lucide-react';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { Badge } from '@/components/ui/badge';
import type { AssessmentFormDefinition } from '@/modules/assessments/domain/assessment.types';
import { AssessmentEntryCard } from './AssessmentEntryCard';
import {
  computeOverallWeightSummary,
  groupAssessmentsByDay,
  type AssessmentTimelineDayGroup,
  type EnrichedAssessmentEntry,
  type OverallWeightSummary,
} from './assessment-view-helpers';

interface TimelineProgressHeaderProps {
  readonly summary: OverallWeightSummary | null;
  readonly weightBaselineLabel: string;
  readonly weightCurrentLabel: string;
  readonly deltaBaselineLabel: string | null;
  readonly expandAllLabel: string;
  readonly collapseAllLabel: string;
  readonly onExpandAll: () => void;
  readonly onCollapseAll: () => void;
}

function TimelineProgressHeader({
  summary,
  weightBaselineLabel,
  weightCurrentLabel,
  deltaBaselineLabel,
  expandAllLabel,
  collapseAllLabel,
  onExpandAll,
  onCollapseAll,
}: TimelineProgressHeaderProps): React.ReactElement {
  return (
    <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-white p-3.5 sm:p-4 rounded-2xl border border-emerald-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-3">
      {summary ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white p-2.5 rounded-xl border border-emerald-200 shadow-2xs font-mono text-center">
            <span className="text-[10px] text-slate-400 block font-bold">{weightBaselineLabel}</span>
            <span className="text-sm font-black text-slate-700">{`${summary.baselineWeightKg} kg`}</span>
          </div>
          <span className="text-slate-400 font-bold">→</span>
          <div className="bg-white p-2.5 rounded-xl border border-emerald-300 shadow-2xs font-mono text-center">
            <span className="text-[10px] text-emerald-800 block font-bold">{weightCurrentLabel}</span>
            <span className="text-sm font-black text-emerald-900">{`${summary.latestWeightKg} kg`}</span>
          </div>
          {deltaBaselineLabel && (
            <div className="px-3 py-1.5 bg-[#1C3B2B] text-white rounded-xl font-mono text-xs font-extrabold flex items-center gap-1 shadow-2xs">
              {summary.totalDeltaKg <= 0 ? (
                <ArrowDownRight className="w-4 h-4 text-[#E7C67A]" />
              ) : (
                <ArrowUpRight className="w-4 h-4 text-rose-300" />
              )}
              <span>{deltaBaselineLabel}</span>
            </div>
          )}
        </div>
      ) : (
        <div />
      )}

      <div className="flex items-center gap-2 ms-auto">
        <button
          type="button"
          onClick={onExpandAll}
          className="px-3 py-1.5 rounded-xl border border-[#1C3B2B]/25 bg-white hover:bg-[#1C3B2B] text-[#1C3B2B] hover:text-white text-xs font-extrabold shadow-2xs transition cursor-pointer"
        >
          {expandAllLabel}
        </button>
        <button
          type="button"
          onClick={onCollapseAll}
          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-extrabold shadow-2xs transition cursor-pointer"
        >
          {collapseAllLabel}
        </button>
      </div>
    </div>
  );
}

interface TimelineDayGroupSectionProps {
  readonly group: AssessmentTimelineDayGroup;
  readonly dayIndex: number;
  readonly isDayExpanded: boolean;
  readonly expandedCards: Readonly<Record<string, boolean>>;
  readonly onToggleDay: (dateKey: string) => void;
  readonly onExpandDayAll: (group: AssessmentTimelineDayGroup) => void;
  readonly onCollapseDayAll: (group: AssessmentTimelineDayGroup) => void;
  readonly onToggleCard: (cardId: string, expanded: boolean) => void;
  readonly formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>;
  readonly locale: AdminUiLocale;
  readonly onArchiveToggle?: (entry: EnrichedAssessmentEntry) => void;
  readonly isPending: boolean;
}

function TimelineDayGroupSection({
  group,
  dayIndex,
  isDayExpanded,
  expandedCards,
  onToggleDay,
  onExpandDayAll,
  onCollapseDayAll,
  onToggleCard,
  formCatalog,
  locale,
  onArchiveToggle,
  isPending,
}: TimelineDayGroupSectionProps): React.ReactElement {
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const tones = ASSESSMENT_CONFIG.patientTimeline.dayHeaderTones;
  const toneKey = tones[dayIndex % tones.length];
  const tone = PATIENT_PROFILE_CONFIG.dossierHeaderTones[toneKey];
  const dayLabel =
    group.relativeLabel === 'today'
      ? copy.timeline.todayLabel
      : group.relativeLabel === 'yesterday'
        ? copy.timeline.yesterdayLabel
        : null;
  const ariaLabel = copy.timeline.dayGroupAria(
    dayLabel ? `${dayLabel} ${group.formattedDate}` : group.formattedDate,
    group.entries.length
  );

  return (
    <section key={group.dateKey} aria-label={ariaLabel} className="relative ps-6">
      <div className="absolute -start-[11px] top-3 w-5 h-5 rounded-full bg-white border-4 border-[#1C3B2B] shadow-xs flex items-center justify-center">
        <span className="w-1.5 h-1.5 rounded-full bg-[#1C3B2B]" />
      </div>

      <div
        className={`w-full flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl border shadow-2xs transition-colors ${tone.headerBg}`}
      >
        <button
          type="button"
          aria-expanded={isDayExpanded}
          onClick={() => onToggleDay(group.dateKey)}
          className="inline-flex flex-wrap items-center gap-2.5 text-start cursor-pointer min-w-0 flex-1"
        >
          {dayLabel && (
            <span className="px-3.5 py-1 rounded-xl bg-[#1C3B2B] text-[#E7C67A] text-sm font-black shadow-2xs">
              {dayLabel}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-xl bg-white/90 border border-slate-200/80 font-mono text-sm sm:text-base font-black ${tone.titleColor}`}
          >
            <Calendar className={`w-4 h-4 shrink-0 ${tone.chevronColor}`} />
            <span>{group.formattedDate}</span>
          </span>
          <Badge
            variant="outline"
            className="bg-white/90 border-slate-200 text-slate-800 text-xs font-extrabold px-2.5 py-1"
          >
            {copy.timeline.formsCount(group.entries.length)}
          </Badge>
          <span
            className={`inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white/80 border border-slate-200/70 ${tone.chevronColor}`}
          >
            {isDayExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
          <span className="sr-only">
            {isDayExpanded ? copy.timeline.collapseDayLabel : copy.timeline.expandDayLabel}
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label={copy.timeline.expandDayFormsLabel}
            title={copy.timeline.expandDayFormsLabel}
            onClick={() => onExpandDayAll(group)}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-emerald-200/80 bg-white/90 text-[#1C3B2B] hover:bg-[#1C3B2B] hover:text-white transition cursor-pointer"
          >
            <ChevronsDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label={copy.timeline.collapseDayFormsLabel}
            title={copy.timeline.collapseDayFormsLabel}
            onClick={() => onCollapseDayAll(group)}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200/80 bg-white/90 text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
          >
            <ChevronsUp className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isDayExpanded && (
        <div className="-ms-[25px] ps-6 border-s-2 border-emerald-200 pt-3 space-y-3">
          {group.entries.map((entry) => (
            <AssessmentEntryCard
              key={entry.id}
              entry={entry}
              formCatalog={formCatalog}
              locale={locale}
              onArchiveToggle={onArchiveToggle}
              isPending={isPending}
              collapsed={!expandedCards[entry.id]}
              onCollapsedChange={(nextCollapsed) => onToggleCard(entry.id, !nextCollapsed)}
            />
          ))}
        </div>
      )}

      <div
        data-testid="timeline-day-dashed-divider"
        aria-hidden="true"
        className="-ms-[25px] h-6 border-s-2 border-dashed border-emerald-300"
      />
    </section>
  );
}

export interface PatientAssessmentsJourneyViewProps {
  readonly assessments: readonly EnrichedAssessmentEntry[];
  readonly overallWeightSummary?: OverallWeightSummary | null;
  readonly formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>;
  readonly locale?: AdminUiLocale;
  readonly onArchiveToggle?: (entry: EnrichedAssessmentEntry) => void;
  readonly isPending?: boolean;
  readonly referenceDate?: Date | string | number | null;
  readonly initialExpandedDays?: readonly string[];
  readonly initialExpandedCardIds?: readonly string[];
  readonly initialExpandedAll?: boolean;
}

/**
 * Chronological vertical timeline of clinical assessments.
 * All day sections and form cards start collapsed by default, with per-day icon controls,
 * top progress Expand All / Collapse All text buttons, distinct day tones, and dashed connectors.
 */
export function PatientAssessmentsJourneyView({
  assessments,
  overallWeightSummary,
  formCatalog,
  locale = 'ar',
  onArchiveToggle,
  isPending = false,
  referenceDate,
  initialExpandedDays = [],
  initialExpandedCardIds = [],
  initialExpandedAll = false,
}: PatientAssessmentsJourneyViewProps): React.ReactElement {
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const profileCopy = getPatientProfileCopy(locale).subRoutes.assessments;
  const dayGroups = groupAssessmentsByDay(assessments, referenceDate);

  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>(() =>
    initialExpandedAll
      ? Object.fromEntries(dayGroups.map((g) => [g.dateKey, true]))
      : Object.fromEntries(initialExpandedDays.map((key) => [key, true]))
  );
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>(() =>
    initialExpandedAll
      ? Object.fromEntries(assessments.map((entry) => [entry.id, true]))
      : Object.fromEntries(initialExpandedCardIds.map((id) => [id, true]))
  );

  const resolvedWeightSummary =
    overallWeightSummary !== undefined
      ? overallWeightSummary
      : computeOverallWeightSummary(assessments);

  const handleToggleDay = (dateKey: string): void => {
    setExpandedDays((prev) => ({ ...prev, [dateKey]: !prev[dateKey] }));
  };

  const handleExpandDayAll = (group: AssessmentTimelineDayGroup): void => {
    setExpandedDays((prev) => ({ ...prev, [group.dateKey]: true }));
    setExpandedCards((prev) => ({
      ...prev,
      ...Object.fromEntries(group.entries.map((e) => [e.id, true])),
    }));
  };

  const handleCollapseDayAll = (group: AssessmentTimelineDayGroup): void => {
    setExpandedDays((prev) => ({ ...prev, [group.dateKey]: false }));
    setExpandedCards((prev) => ({
      ...prev,
      ...Object.fromEntries(group.entries.map((e) => [e.id, false])),
    }));
  };

  const handleExpandAll = (): void => {
    setExpandedDays(Object.fromEntries(dayGroups.map((g) => [g.dateKey, true])));
    setExpandedCards(Object.fromEntries(assessments.map((entry) => [entry.id, true])));
  };

  const handleCollapseAll = (): void => {
    setExpandedDays({});
    setExpandedCards({});
  };

  return (
    <div className="space-y-5">
      <TimelineProgressHeader
        summary={resolvedWeightSummary}
        weightBaselineLabel={copy.vitalsTrajectory.weightBaseline}
        weightCurrentLabel={copy.vitalsTrajectory.weightCurrent}
        deltaBaselineLabel={
          resolvedWeightSummary
            ? profileCopy.deltaBaselineLabel(resolvedWeightSummary.totalDeltaKg)
            : null
        }
        expandAllLabel={copy.timeline.expandAllLabel}
        collapseAllLabel={copy.timeline.collapseAllLabel}
        onExpandAll={handleExpandAll}
        onCollapseAll={handleCollapseAll}
      />

      <div className="relative ms-4">
        {dayGroups.map((group, idx) => (
          <TimelineDayGroupSection
            key={group.dateKey}
            group={group}
            dayIndex={idx}
            isDayExpanded={Boolean(expandedDays[group.dateKey])}
            expandedCards={expandedCards}
            onToggleDay={handleToggleDay}
            onExpandDayAll={handleExpandDayAll}
            onCollapseDayAll={handleCollapseDayAll}
            onToggleCard={(cardId, expanded) =>
              setExpandedCards((prev) => ({ ...prev, [cardId]: expanded }))
            }
            formCatalog={formCatalog}
            locale={locale}
            onArchiveToggle={onArchiveToggle}
            isPending={isPending}
          />
        ))}
      </div>
    </div>
  );
}
