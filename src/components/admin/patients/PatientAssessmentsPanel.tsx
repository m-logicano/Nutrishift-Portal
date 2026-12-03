'use client';

import React, { useMemo, useState, useSyncExternalStore, useTransition } from 'react';
import {
  AlertTriangle,
  Archive,
  ClipboardCheck,
  FilterX,
  Loader2,
  RotateCcw,
  Send,
} from 'lucide-react';
import { transitionAssessmentStatusAction } from '@/actions/online-care';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { AppointmentDoc } from '@/lib/erpnext/types';
import { cn } from '@/lib/utils';
import type {
  AppointmentAssessmentDispatch,
  AssessmentFormDefinition,
  PatientAssessmentLedgerEntry,
} from '@/modules/assessments/domain/assessment.types';
import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  calculateAssessmentTrajectories,
  computeOverallWeightSummary,
  filterAssessmentEntries,
  paginateAssessmentEntries,
  resolveFormMeta,
  resolveLastAppointment,
  resolveRegisteredFilterForms,
  type AssessmentFiltersState,
  type AssessmentViewMode,
  type EnrichedAssessmentEntry,
} from './assessments/assessment-view-helpers';
import { AssessmentPaginationBar } from './assessments/AssessmentPaginationBar';
import { PatientAssessmentsCardsView } from './assessments/PatientAssessmentsCardsView';
import { PatientAssessmentsJourneyView } from './assessments/PatientAssessmentsJourneyView';
import { PatientAssessmentsLedgerView } from './assessments/PatientAssessmentsLedgerView';
import { PatientAssessmentsToolbar } from './assessments/PatientAssessmentsToolbar';

const INITIAL_FILTERS: AssessmentFiltersState = {
  searchQuery: '',
  selectedFormIds: [],
  status: 'all',
  datePreset: 'all',
  dateFrom: '',
  dateTo: '',
  onlyWithAlerts: false,
  onlyLastAppointment: false,
};

export interface PatientAssessmentsPanelProps {
  readonly patientId: string;
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
  readonly assessments: readonly PatientAssessmentLedgerEntry[];
  readonly dispatches: readonly AppointmentAssessmentDispatch[];
  readonly appointments?: readonly AppointmentDoc[];
  readonly appointmentsError?: string | null;
  readonly formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>;
  readonly locale?: AdminUiLocale;
  readonly initialTimelineExpanded?: boolean;
}

function subscribeViewMode(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener(ASSESSMENT_CONFIG.patientTimeline.viewModeChangeEvent, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(ASSESSMENT_CONFIG.patientTimeline.viewModeChangeEvent, callback);
  };
}

function getViewModeSnapshot(): AssessmentViewMode {
  if (typeof window === 'undefined') return 'timeline';
  try {
    const saved = localStorage.getItem(
      ASSESSMENT_CONFIG.patientTimeline.viewModeStorageKey
    ) as AssessmentViewMode | null;
    if (saved === 'timeline' || saved === 'cards' || saved === 'ledger') {
      return saved;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return 'timeline';
}

const getViewModeServerSnapshot = (): AssessmentViewMode => 'timeline';

export function PatientAssessmentsPanel({
  patientId,
  patientName,
  patientPhone,
  assessments,
  dispatches,
  appointments = [],
  appointmentsError = null,
  formCatalog,
  locale = 'ar',
  initialTimelineExpanded = false,
}: PatientAssessmentsPanelProps): React.ReactElement {
  const activeViewMode = useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getViewModeServerSnapshot
  );
  const [filters, setFilters] = useState<AssessmentFiltersState>(INITIAL_FILTERS);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(
    ASSESSMENT_CONFIG.patientTimeline.defaultPageSize
  );

  const handleViewModeChange = (mode: AssessmentViewMode): void => {
    try {
      localStorage.setItem(ASSESSMENT_CONFIG.patientTimeline.viewModeStorageKey, mode);
    } catch {
      // Ignore storage restrictions
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(ASSESSMENT_CONFIG.patientTimeline.viewModeChangeEvent));
    }
  };

  const handleFiltersChange = (nextFilters: AssessmentFiltersState): void => {
    setFilters(nextFilters);
    setPage(1);
  };

  const handleResetFilters = (): void => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const handlePageSizeChange = (nextSize: number): void => {
    setPageSize(nextSize);
    setPage(1);
  };

  const copy = getPatientProfileCopy(locale).subRoutes.assessments;
  const assessCopy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const dir = locale === 'en' ? 'ltr' : 'rtl';

  const [activeEntry, setActiveEntry] = useState<EnrichedAssessmentEntry | null>(null);
  const [actionType, setActionType] = useState<'archive' | 'restore'>('archive');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleArchiveToggle = (entry: EnrichedAssessmentEntry): void => {
    setActiveEntry(entry);
    setActionType(entry.status === 'Archived' ? 'restore' : 'archive');
    setActionError(null);
  };

  const handleConfirmStatusTransition = (): void => {
    if (!activeEntry) return;
    setActionError(null);
    startTransition(async () => {
      const nextStatus = actionType === 'archive' ? 'Archived' : 'In_Review';
      const res = await transitionAssessmentStatusAction({
        assessmentId: activeEntry.id,
        expectedVersion: activeEntry.version,
        nextStatus,
      });

      if (!res.success) {
        setActionError(res.error || copy.archiveError);
        return;
      }

      setActiveEntry(null);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(PATIENT_PROFILE_CONFIG.events.refreshRequested, {
            detail: { patientId },
          })
        );
      }
    });
  };

  const enrichedEntries = useMemo(
    () => calculateAssessmentTrajectories(assessments, locale, formCatalog, appointments),
    [assessments, locale, formCatalog, appointments]
  );

  const overallWeightSummary = useMemo(
    () => computeOverallWeightSummary(enrichedEntries),
    [enrichedEntries]
  );

  const formOptions = useMemo(
    () => resolveRegisteredFilterForms(formCatalog, locale),
    [formCatalog, locale]
  );

  const formCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of assessments) {
      counts[entry.formId] = (counts[entry.formId] ?? 0) + 1;
    }
    return counts;
  }, [assessments]);

  const lastAppointment = useMemo(
    () => resolveLastAppointment(appointments),
    [appointments]
  );

  const filteredEntries = useMemo(
    () =>
      filterAssessmentEntries(enrichedEntries, filters, {
        lastAppointmentId: lastAppointment?.id ?? null,
      }),
    [enrichedEntries, filters, lastAppointment]
  );

  const paginated = useMemo(
    () => paginateAssessmentEntries(filteredEntries, page, pageSize),
    [filteredEntries, page, pageSize]
  );

  return (
    <div dir={dir} className="space-y-6">
      {/* Assessments Ledger Card */}
      <Card className="bg-white rounded-2xl border-slate-200/90 shadow-2xs overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between py-4 px-6 border-b border-slate-100 bg-indigo-50/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-indigo-200 flex items-center justify-center text-indigo-700 shrink-0">
              <ClipboardCheck className="w-4 h-4" />
            </div>
            <CardTitle className="text-sm font-extrabold text-indigo-950">
              {copy.ledgerTitle}
            </CardTitle>
          </div>
          <Badge
            variant="outline"
            className="bg-white border-indigo-200 text-indigo-900 font-mono text-xs font-bold"
          >
            {copy.totalBadge(assessments.length)}
          </Badge>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 space-y-4">
          {appointmentsError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs font-semibold text-amber-900"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{assessCopy.filters.appointmentsLoadErrorBanner}</span>
            </div>
          )}

          {assessments.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
              <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">{copy.emptyAssessmentsTitle}</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {copy.emptyAssessmentsDescription}
              </p>
            </div>
          ) : (
            <>
              <PatientAssessmentsToolbar
                activeViewMode={activeViewMode}
                onViewModeChange={handleViewModeChange}
                filters={filters}
                onFiltersChange={handleFiltersChange}
                onResetFilters={handleResetFilters}
                formOptions={formOptions}
                formCounts={formCounts}
                lastAppointment={lastAppointment}
                appointmentsError={appointmentsError}
                totalCount={assessments.length}
                filteredCount={filteredEntries.length}
                locale={locale}
              />

              {filteredEntries.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2 rounded-xl bg-slate-50 border border-dashed border-slate-200">
                  <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
                    <FilterX className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-800">
                    {assessCopy.filters.noMatchingTitle}
                  </h4>
                  <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                    {assessCopy.filters.noMatchingDescription}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetFilters}
                    className="text-xs font-bold mt-1"
                  >
                    {assessCopy.filters.resetFilters}
                  </Button>
                </div>
              ) : (
                <>
                  {activeViewMode === 'timeline' ? (
                    <PatientAssessmentsJourneyView
                      assessments={paginated.pageItems}
                      overallWeightSummary={overallWeightSummary}
                      formCatalog={formCatalog}
                      locale={locale}
                      onArchiveToggle={handleArchiveToggle}
                      isPending={isPending}
                      initialExpandedAll={initialTimelineExpanded}
                    />
                  ) : activeViewMode === 'cards' ? (
                    <PatientAssessmentsCardsView
                      assessments={paginated.pageItems}
                      formCatalog={formCatalog}
                      locale={locale}
                      onArchiveToggle={handleArchiveToggle}
                      initialExpandedAll={initialTimelineExpanded}
                      isPending={isPending}
                    />
                  ) : (
                    <PatientAssessmentsLedgerView
                      assessments={paginated.pageItems}
                      locale={locale}
                      onArchiveToggle={handleArchiveToggle}
                      isPending={isPending}
                    />
                  )}

                  <AssessmentPaginationBar
                    currentPage={paginated.currentPage}
                    totalPages={paginated.totalPages}
                    pageSize={paginated.pageSize}
                    totalItems={paginated.totalItems}
                    startIndex={paginated.startIndex}
                    endIndex={paginated.endIndex}
                    onPageChange={setPage}
                    onPageSizeChange={handlePageSizeChange}
                    locale={locale}
                  />
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Dispatches Card */}
      <Card className="bg-white rounded-2xl border-slate-200/90 shadow-2xs overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between py-4 px-6 border-b border-slate-100 bg-emerald-50/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-emerald-200 flex items-center justify-center text-[#1C3B2B] shrink-0">
              <Send className="w-4 h-4" />
            </div>
            <CardTitle className="text-sm font-extrabold text-emerald-950">
              {copy.dispatchesTitle}
            </CardTitle>
          </div>
          <Badge
            variant="outline"
            className="bg-white border-emerald-200 text-emerald-900 font-mono text-xs font-bold"
          >
            {copy.totalBadge(dispatches.length)}
          </Badge>
        </CardHeader>

        <CardContent className="p-5">
          {dispatches.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200 text-xs text-slate-500">
              {copy.emptyDispatchesDescription}
            </div>
          ) : (
            <div className="space-y-3">
              {dispatches.map((dispatch) => {
                const formMeta = resolveFormMeta(dispatch.formId, locale, formCatalog);
                return (
                  <div
                    key={dispatch.id}
                    className="p-4 rounded-xl border border-slate-200/80 hover:border-emerald-200 hover:bg-emerald-50/15 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-xs font-bold text-slate-900">{formMeta.title}</h4>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[10px] font-bold px-2 py-0.5',
                            formMeta.isExternal
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          )}
                        >
                          {formMeta.badge}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-slate-500 font-mono text-[11px]">
                        <span className="font-extrabold text-slate-800">
                          {dispatch.appointmentId}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600 font-sans">
                          {copy.attemptsLabel(dispatch.attemptCount)}
                        </span>
                        {dispatch.lastError && (
                          <span className="text-rose-600 font-semibold font-sans">
                            ({dispatch.lastError})
                          </span>
                        )}
                      </div>
                    </div>

                    <AssessmentLinkActions
                      variant="inline"
                      appointmentId={dispatch.appointmentId}
                      patientId={patientId}
                      patientName={patientName || dispatch.patientName}
                      patientPhone={patientPhone || dispatch.patientPhone || undefined}
                      assessmentUrl={dispatch.assessmentUrl}
                      dispatchStatus={dispatch.dispatchStatus}
                      submittedAssessmentId={dispatch.submittedAssessmentId}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Confirmation Dialog for Archive / Restore */}
      <Dialog
        open={activeEntry != null}
        onOpenChange={(open) => {
          if (!open && !isPending) {
            setActiveEntry(null);
            setActionError(null);
          }
        }}
      >
        <DialogContent dir={dir} className="max-w-md">
          <DialogHeader className={dir === 'rtl' ? 'text-right' : 'text-left'}>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              {actionType === 'archive' ? (
                <Archive className="w-5 h-5 text-amber-600" />
              ) : (
                <RotateCcw className="w-5 h-5 text-emerald-600" />
              )}
              <span>
                {actionType === 'archive' ? copy.archiveConfirmTitle : copy.restoreConfirmTitle}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 mt-2 leading-relaxed">
              {actionType === 'archive'
                ? copy.archiveConfirmDescription
                : copy.restoreConfirmDescription}
            </DialogDescription>
          </DialogHeader>

          {actionError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
            >
              {actionError}
            </div>
          )}

          <DialogFooter className="flex flex-row items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={() => {
                setActiveEntry(null);
                setActionError(null);
              }}
              className="text-xs font-semibold"
            >
              {copy.cancelAction}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={handleConfirmStatusTransition}
              className={cn(
                'text-xs font-bold text-white',
                actionType === 'archive'
                  ? 'bg-amber-700 hover:bg-amber-800'
                  : 'bg-[#1C3B2B] hover:bg-[#12251B]'
              )}
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin me-1.5" />
                  <span>{copy.archiving}</span>
                </>
              ) : (
                <span>{copy.confirmAction}</span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
