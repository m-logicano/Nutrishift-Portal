'use client';

import React from 'react';
import {
  Plus,
  ChevronDown,
  HeartPulse,
  Scale,
  ClipboardList,
  GitBranch,
  Check,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { AdminUiLocale } from '@/config/locale';
import type { AppointmentAssessmentSummary } from '@/modules/assessments/domain/assessment.types';
import type { AppointmentWorkflowSummary } from '@/lib/workflows/patient-workflows.service';

export interface AppointmentDataDropdownProps {
  readonly appointmentId: string;
  readonly patientId: string;
  readonly patientName: string;
  readonly appointmentDate?: string;
  readonly doctorName?: string;
  readonly hasVitals?: boolean;
  readonly assessmentSummary?: AppointmentAssessmentSummary | null;
  readonly workflowSummary?: AppointmentWorkflowSummary | null;
  readonly onOpenVitals: () => void;
  readonly onOpenInBody: () => void;
  readonly onOpenAssessments?: () => void;
  readonly onOpenWorkflows?: () => void;
  readonly className?: string;
  readonly locale?: AdminUiLocale;
}

/**
 * Reusable Action Dropdown for adding clinical visit data (Vital Signs, InBody Scans, Assessments).
 */
export function AppointmentDataDropdown({
  hasVitals = false,
  assessmentSummary,
  workflowSummary,
  onOpenVitals,
  onOpenInBody,
  onOpenAssessments,
  onOpenWorkflows,
  className,
  locale = 'ar',
}: AppointmentDataDropdownProps): React.ReactElement {
  const isAr = locale === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const copy = (isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en).dataDropdown;

  const totalAssessments = assessmentSummary?.totalForms ?? 0;
  const completedAssessments = assessmentSummary?.completedCount ?? 0;
  const isAllAssessmentsComplete =
    totalAssessments > 0 && completedAssessments === totalAssessments;

  return (
    <DropdownMenu dir={dir}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          dir={dir}
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20',
            hasVitals
              ? 'bg-emerald-50/80 text-emerald-900 border-emerald-300 hover:bg-emerald-100/90'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50',
            className
          )}
          title={copy.triggerTitle}
        >
          <Plus className="w-3.5 h-3.5 text-[#C59B48] shrink-0" />
          <span>{copy.triggerLabel}</span>
          {hasVitals ? (
            <span
              className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-bold shrink-0"
              title={copy.vitalsRecordedBadge}
            >
              ✓
            </span>
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
          )}
          <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={4}
        className={cn(
          'w-80 p-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 space-y-0.5',
          isAr ? 'text-right' : 'text-left'
        )}
      >
        <DropdownMenuLabel
          className={cn(
            'px-2 py-1.5 text-[11px] font-bold text-slate-400 tracking-wider',
            isAr ? 'text-right' : 'text-left'
          )}
        >
          {copy.triggerTitle}
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1 bg-slate-100" />

        {/* 1. Vital Signs Option */}
        <DropdownMenuItem
          onClick={onOpenVitals}
          className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-800 hover:bg-emerald-50/60 hover:text-emerald-950 cursor-pointer transition-colors focus:bg-emerald-50/60 focus:outline-none"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-100/70 text-emerald-800 flex items-center justify-center shrink-0">
              <HeartPulse className="w-3.5 h-3.5" />
            </div>
            <div className={cn('min-w-0', isAr ? 'text-right' : 'text-left')}>
              <span className="font-semibold block truncate">{copy.vitalsItem}</span>
              <span className="text-[10px] text-slate-400 block truncate">
                {hasVitals ? copy.vitalsRecordedBadge : copy.vitalsPendingBadge}
              </span>
            </div>
          </div>
          {hasVitals ? (
            <Badge variant="outline" className="text-[10px] font-mono bg-emerald-50 text-emerald-800 border-emerald-300 px-1.5 py-0.2 shrink-0">
              <Check className="w-2.5 h-2.5 mx-0.5 inline" />
              {copy.vitalsRecordedBadge}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[10px] font-mono bg-slate-50 text-slate-500 border-slate-200 px-1.5 py-0.2 shrink-0">
              +
            </Badge>
          )}
        </DropdownMenuItem>

        {/* 2. InBody Option */}
        <DropdownMenuItem
          onClick={onOpenInBody}
          className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-800 hover:bg-amber-50/60 hover:text-amber-950 cursor-pointer transition-colors focus:bg-amber-50/60 focus:outline-none"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-100/70 text-amber-800 flex items-center justify-center shrink-0">
              <Scale className="w-3.5 h-3.5" />
            </div>
            <div className={cn('min-w-0', isAr ? 'text-right' : 'text-left')}>
              <span className="font-semibold block truncate">{copy.inbodyItem}</span>
              <span className="text-[10px] text-slate-400 block truncate">{copy.inbodyDesc}</span>
            </div>
          </div>
          <Badge variant="outline" className="text-[10px] font-mono bg-amber-50 text-amber-800 border-amber-300 px-1.5 py-0.2 shrink-0">
            InBody
          </Badge>
        </DropdownMenuItem>

        {/* 3. Clinical Assessments Option */}
        {onOpenAssessments && (
          <DropdownMenuItem
            onClick={onOpenAssessments}
            className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-800 hover:bg-indigo-50/60 hover:text-indigo-950 cursor-pointer transition-colors focus:bg-indigo-50/60 focus:outline-none"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-indigo-100/70 text-indigo-800 flex items-center justify-center shrink-0">
                <ClipboardList className="w-3.5 h-3.5" />
              </div>
              <div className={cn('min-w-0', isAr ? 'text-right' : 'text-left')}>
                <span className="font-semibold block truncate">{copy.assessmentsItem}</span>
                <span className="text-[10px] text-slate-400 block truncate">
                  {totalAssessments > 0
                    ? `${completedAssessments}/${totalAssessments} ${
                        isAllAssessmentsComplete
                          ? copy.assessmentsAllComplete
                          : copy.assessmentsPending
                      }`
                    : copy.assessmentsNone}
                </span>
              </div>
            </div>
            {totalAssessments > 0 ? (
              <Badge
                variant="outline"
                className={cn(
                  'text-[10px] font-mono px-1.5 py-0.2 shrink-0',
                  isAllAssessmentsComplete
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : completedAssessments > 0
                    ? 'bg-sky-50 text-sky-800 border-sky-300'
                    : 'bg-amber-50 text-amber-800 border-amber-300'
                )}
              >
                {isAllAssessmentsComplete && <Check className="w-2.5 h-2.5 mx-0.5 inline" />}
                {completedAssessments}/{totalAssessments}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-[10px] font-mono bg-slate-50 text-slate-500 border-slate-200 px-1.5 py-0.2 shrink-0"
              >
                +
              </Badge>
            )}
          </DropdownMenuItem>
        )}

        {/* 4. Patient Workflows Option (directly below Assessments) */}
        {onOpenWorkflows && (
          <DropdownMenuItem
            onClick={onOpenWorkflows}
            className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-800 hover:bg-[#1C3B2B]/5 hover:text-[#1C3B2B] cursor-pointer transition-colors focus:bg-[#1C3B2B]/5 focus:outline-none"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#C59B48]/15 text-[#1C3B2B] flex items-center justify-center shrink-0">
                <GitBranch className="w-3.5 h-3.5" />
              </div>
              <div className={cn('min-w-0', isAr ? 'text-right' : 'text-left')}>
                <span className="font-semibold block truncate">{copy.workflowsItem}</span>
                <span className="text-[10px] text-slate-400 block truncate">
                  {workflowSummary && workflowSummary.totalRuns > 0
                    ? workflowSummary.failedCount > 0
                      ? copy.workflowsFailedBadge(workflowSummary.failedCount)
                      : workflowSummary.runningCount > 0
                      ? copy.workflowsRunningBadge(workflowSummary.runningCount)
                      : copy.workflowsRunsBadge(workflowSummary.completedCount, workflowSummary.totalRuns)
                    : copy.workflowsNone}
                </span>
              </div>
            </div>
            {workflowSummary && workflowSummary.totalRuns > 0 ? (
              <Badge
                variant="outline"
                className={cn(
                  'text-[10px] font-mono px-1.5 py-0.2 shrink-0',
                  workflowSummary.failedCount > 0
                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                    : workflowSummary.runningCount > 0
                    ? 'bg-sky-50 text-sky-800 border-sky-300'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                )}
              >
                {workflowSummary.failedCount > 0
                  ? `${workflowSummary.failedCount}!`
                  : `${workflowSummary.completedCount}/${workflowSummary.totalRuns}`}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-[10px] font-mono bg-slate-50 text-slate-500 border-slate-200 px-1.5 py-0.2 shrink-0"
              >
                —
              </Badge>
            )}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
