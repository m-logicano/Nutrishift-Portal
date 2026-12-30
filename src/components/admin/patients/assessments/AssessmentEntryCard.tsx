'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Eye,
  MoreVertical,
  RotateCcw,
} from 'lucide-react';
import { CARE_CONFIG } from '@/config/care';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { extractAssessmentAiMeta } from '@/components/admin/assessments/dynamic';
import { formatDateDDMMYYYY } from '@/lib/formatters/date';
import { formatTime12h } from '@/lib/formatters/time';
import { Badge } from '@/components/ui/badge';
import { MessageDeliveryStatusBadge } from '@/components/communications/MessageDeliveryStatusBadge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { AssessmentFormDefinition } from '@/modules/assessments/domain/assessment.types';
import { AssessmentAnswersAccordion } from './AssessmentAnswersAccordion';
import { AssessmentAppointmentBadge } from './AssessmentAppointmentBadge';
import { AssessmentCollectiveColumns } from './AssessmentCollectiveColumns';
import type { EnrichedAssessmentEntry } from './assessment-view-helpers';

export type AssessmentCardTab = 'summary' | 'details';

interface AssessmentCardTabsProps {
  readonly activeTab: AssessmentCardTab;
  readonly summaryLabel: string;
  readonly detailsLabel: string;
  readonly onChange: (tab: AssessmentCardTab) => void;
}

function AssessmentCardTabs({
  activeTab,
  summaryLabel,
  detailsLabel,
  onChange,
}: AssessmentCardTabsProps): React.ReactElement {
  const tabs: readonly { readonly id: AssessmentCardTab; readonly label: string }[] = [
    { id: 'summary', label: summaryLabel },
    { id: 'details', label: detailsLabel },
  ];

  return (
    <div
      role="tablist"
      className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              isActive
                ? 'bg-[#1C3B2B] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

interface MoreActionsMenuProps {
  readonly entry: EnrichedAssessmentEntry;
  readonly locale: AdminUiLocale;
  readonly fullReviewUrl: string;
  readonly moreActionsLabel: string;
  readonly viewReviewLabel: string;
  readonly archiveLabel: string;
  readonly restoreLabel: string;
  readonly onArchiveToggle?: (entry: EnrichedAssessmentEntry) => void;
  readonly isPending: boolean;
}

function MoreActionsMenu({
  entry,
  locale,
  fullReviewUrl,
  moreActionsLabel,
  viewReviewLabel,
  archiveLabel,
  restoreLabel,
  onArchiveToggle,
  isPending,
}: MoreActionsMenuProps): React.ReactElement {
  return (
    <DropdownMenu dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={moreActionsLabel}
          title={moreActionsLabel}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition cursor-pointer"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[12rem] p-1">
        <DropdownMenuItem asChild>
          <a
            href={fullReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-2.5 py-2 text-xs font-bold text-[#1C3B2B] hover:bg-emerald-50 rounded-lg"
          >
            <Eye className="w-3.5 h-3.5 text-[#C59B48] shrink-0" />
            <span>{viewReviewLabel}</span>
          </a>
        </DropdownMenuItem>

        {onArchiveToggle && (
          <DropdownMenuItem
            disabled={isPending}
            onSelect={() => onArchiveToggle(entry)}
            className="flex items-center gap-2 px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-amber-50 hover:text-amber-900 rounded-lg"
          >
            {entry.status === 'Archived' ? (
              <>
                <RotateCcw className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>{restoreLabel}</span>
              </>
            ) : (
              <>
                <Archive className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{archiveLabel}</span>
              </>
            )}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface CardTitleBlockProps {
  readonly entry: EnrichedAssessmentEntry;
  readonly locale: AdminUiLocale;
  readonly statusClass: string;
  readonly showLeadingIcon: boolean;
  readonly showDateInHeader: boolean;
  readonly onToggleCollapse: () => void;
}

function CardTitleBlock({
  entry,
  locale,
  statusClass,
  showLeadingIcon,
  showDateInHeader,
  onToggleCollapse,
}: CardTitleBlockProps): React.ReactElement {
  const displayTime = entry.submittedTimeStr
    ? formatTime12h(entry.submittedTimeStr, { locale })
    : null;
  const displayDate =
    showDateInHeader && entry.submittedDateKey ? formatDateDDMMYYYY(entry.submittedDateKey) : null;
  const formattedTimestamp = [displayDate, displayTime].filter(Boolean).join(' • ');

  return (
    <div
      onClick={onToggleCollapse}
      className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer select-none rounded-lg -mx-1 px-1 py-0.5 hover:bg-slate-50/70 transition-colors"
    >
      {showLeadingIcon && (
        <div className="w-10 h-10 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0 shadow-2xs">
          <ClipboardCheck className="w-5 h-5" />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <h3 className="text-sm font-extrabold text-slate-900">{entry.displayTitle}</h3>
        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusClass}`}>
          {entry.status}
        </span>
        <Badge variant="outline" className="text-[10px] font-bold text-slate-600 bg-slate-50">
          {entry.formBadge}
        </Badge>
        {(entry.recommendationDispatch && entry.recommendationDispatch.attemptCount > 0) ||
        Boolean(entry.publicRecommendations?.trim()) ? (
          <MessageDeliveryStatusBadge
            status={entry.recommendationDispatch?.status ?? 'not_sent'}
            isOutdated={entry.recommendationDispatch?.isOutdated ?? false}
            size="xs"
            locale={locale}
          />
        ) : null}
        {formattedTimestamp && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50/70 border border-emerald-200/70 text-[11px] font-semibold text-emerald-800">
            <Clock className="w-3 h-3 shrink-0" />
            <span>{formattedTimestamp}</span>
          </span>
        )}
        <span className="font-mono text-[11px] font-semibold text-slate-500">
          {`#${entry.id.slice(0, 8)}`}
        </span>
      </div>
    </div>
  );
}

interface CardSummaryBodyProps {
  readonly entry: EnrichedAssessmentEntry;
  readonly formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>;
  readonly locale: AdminUiLocale;
  readonly clinicalAlertsLabel: string;
  readonly notesPrefix: string;
}

function CardSummaryBody({
  entry,
  formCatalog,
  locale,
  clinicalAlertsLabel,
  notesPrefix,
}: CardSummaryBodyProps): React.ReactElement {
  return (
    <div role="tabpanel" className="space-y-3">
      <AssessmentCollectiveColumns
        entry={entry}
        formCatalog={formCatalog}
        locale={locale}
      />

      {entry.alertTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
          <span className="font-bold text-slate-600 flex items-center gap-1 text-[11px]">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            <span>{clinicalAlertsLabel}:</span>
          </span>
          {entry.alertTags.map((tag, idx) => (
            <span
              key={idx}
              className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200 font-bold text-[10px]"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {entry.staffNotes && (
        <div className="text-xs text-slate-600 bg-amber-50/50 p-2.5 rounded-lg border border-amber-200/60">
          <strong className="text-amber-900 font-semibold">{notesPrefix}</strong>{' '}
          {entry.staffNotes}
        </div>
      )}
    </div>
  );
}

export interface AssessmentEntryCardProps {
  readonly entry: EnrichedAssessmentEntry;
  readonly formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>;
  readonly locale?: AdminUiLocale;
  readonly onArchiveToggle?: (entry: EnrichedAssessmentEntry) => void;
  readonly isPending?: boolean;
  readonly showLeadingIcon?: boolean;
  readonly showDateInHeader?: boolean;
  readonly defaultTab?: AssessmentCardTab;
  readonly initialCollapsed?: boolean;
  readonly collapsed?: boolean;
  readonly onCollapsedChange?: (collapsed: boolean) => void;
}

/**
 * Unified collapsible assessment card with inline timestamp/ID, direct sub-title appointment metadata,
 * header-row Clinical Summary vs View Responses tabs, and a 3-dot More Actions menu.
 */
export function AssessmentEntryCard({
  entry,
  formCatalog,
  locale = 'ar',
  onArchiveToggle,
  isPending = false,
  showLeadingIcon = false,
  showDateInHeader = false,
  defaultTab = 'summary',
  initialCollapsed = true,
  collapsed,
  onCollapsedChange,
}: AssessmentEntryCardProps): React.ReactElement {
  const [activeTab, setActiveTab] = useState<AssessmentCardTab>(defaultTab);
  const [internalCollapsed, setInternalCollapsed] = useState<boolean>(initialCollapsed);
  const isCollapsed = collapsed !== undefined ? collapsed : internalCollapsed;
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const profileCopy = getPatientProfileCopy(locale).subRoutes.assessments;
  const statusStyles = PATIENT_PROFILE_CONFIG.assessmentStatusStyles as Readonly<Record<string, string>>;
  const aiMeta = extractAssessmentAiMeta(entry.sections);
  const fullReviewUrl = `${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(entry.id)}`;
  const collapseLabel = isCollapsed
    ? copy.collectiveSummary.expandFormLabel
    : copy.collectiveSummary.collapseFormLabel;

  const setCollapsedState = (nextCollapsed: boolean): void => {
    if (collapsed === undefined) {
      setInternalCollapsed(nextCollapsed);
    }
    onCollapsedChange?.(nextCollapsed);
  };

  const handleTabSelect = (tab: AssessmentCardTab): void => {
    setActiveTab(tab);
    setCollapsedState(false);
  };

  return (
    <article className="bg-white rounded-2xl border border-slate-200/90 hover:border-emerald-200 p-4 sm:p-5 shadow-xs space-y-3.5 transition-all">
      <div className={`${isCollapsed ? '' : 'border-b border-slate-100 pb-3 '}space-y-2.5`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <CardTitleBlock
            entry={entry}
            locale={locale}
            statusClass={statusStyles[entry.status] || PATIENT_PROFILE_CONFIG.defaultBadgeStyle}
            showLeadingIcon={showLeadingIcon}
            showDateInHeader={showDateInHeader}
            onToggleCollapse={() => setCollapsedState(!isCollapsed)}
          />

          <div className="flex items-center flex-wrap gap-2 self-end lg:self-center shrink-0">
            <AssessmentCardTabs
              activeTab={activeTab}
              summaryLabel={copy.collectiveSummary.summaryTabLabel}
              detailsLabel={copy.collectiveSummary.detailsTabLabel}
              onChange={handleTabSelect}
            />

            {aiMeta?.googleDocUrl && (
              <a
                href={aiMeta.googleDocUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#1C3B2B] font-bold text-xs transition"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#C59B48]" />
                <span>{copy.review.aiViewGoogleDoc}</span>
              </a>
            )}

            <MoreActionsMenu
              entry={entry}
              locale={locale}
              fullReviewUrl={fullReviewUrl}
              moreActionsLabel={copy.collectiveSummary.moreActionsLabel}
              viewReviewLabel={profileCopy.viewReviewLabel}
              archiveLabel={profileCopy.archiveLabel}
              restoreLabel={profileCopy.restoreLabel}
              onArchiveToggle={onArchiveToggle}
              isPending={isPending}
            />

            <button
              type="button"
              aria-expanded={!isCollapsed}
              aria-label={collapseLabel}
              title={collapseLabel}
              onClick={() => setCollapsedState(!isCollapsed)}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
            >
              {isCollapsed ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <AssessmentAppointmentBadge
          appointmentId={entry.appointmentId}
          linkedAppointment={entry.linkedAppointment}
          locale={locale}
        />
      </div>

      {!isCollapsed &&
        (activeTab === 'summary' ? (
          <CardSummaryBody
            entry={entry}
            formCatalog={formCatalog}
            locale={locale}
            clinicalAlertsLabel={copy.peekDialog.clinicalAlerts}
            notesPrefix={profileCopy.notesPrefix}
          />
        ) : (
          <div role="tabpanel">
            <AssessmentAnswersAccordion
              entry={entry}
              formCatalog={formCatalog}
              locale={locale}
            />
          </div>
        ))}
    </article>
  );
}
