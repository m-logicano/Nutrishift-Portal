'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ChevronDown, ClipboardCheck, Archive, Loader2, ShieldAlert, AlertTriangle } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import {
  transitionAssessmentStatusAction,
  getAssessmentProfileDiffServerAction,
  approveAndSyncAssessmentServerAction,
} from '@/actions/online-care';
import type {
  AssessmentVitals,
  FormAnalysisConfig,
  InternalFormSection,
} from '@/modules/assessments/domain/assessment.types';
import { ConflictResolutionDialog } from './ConflictResolutionDialog';
import { AssessmentProfileDiffDialog } from './AssessmentProfileDiffDialog';
import { CollectiveSectionAnalysisPanel } from './CollectiveSectionAnalysisPanel';
import type { AssessmentProfileDiffPreview } from '@/modules/assessments/application/get-assessment-profile-diff.action';

export interface AssessmentReviewActionsBarProps {
  readonly assessmentId: string;
  readonly status: string;
  readonly version: number;
  readonly patientId?: string | null;
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
  readonly conflictReason?: string | null;
  readonly initialStaffNotes?: string | null;
  readonly analysisConfig?: FormAnalysisConfig | null;
  readonly schemaSections?: readonly InternalFormSection[];
  readonly allSectionsData?: Record<string, unknown>;
  readonly vitals?: AssessmentVitals | null;
  readonly canEditDoctorNotes?: boolean;
  readonly locale?: AdminUiLocale;
}

export function AssessmentReviewActionsBar({
  assessmentId,
  status,
  version,
  patientId,
  patientName,
  patientPhone,
  conflictReason,
  initialStaffNotes,
  analysisConfig = null,
  schemaSections = [],
  allSectionsData = {},
  vitals,
  canEditDoctorNotes = true,
  locale = 'ar',
}: AssessmentReviewActionsBarProps): React.ReactElement {
  const router = useRouter();
  const copy = (locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr).review;

  const [isSummaryOpen, setIsSummaryOpen] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [diffPreview, setDiffPreview] = useState<AssessmentProfileDiffPreview | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleOpenApproveDiff = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await getAssessmentProfileDiffServerAction(assessmentId);
      if (!res.success || !res.data) {
        setErrorMsg(res.error || copy.diffPreviewFailed);
        return;
      }
      setDiffPreview(res.data);
      setDiffOpen(true);
    });
  };

  const handleTransition = (nextStatus: 'In_Review' | 'Approved' | 'Archived') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await transitionAssessmentStatusAction({
        assessmentId,
        expectedVersion: version,
        nextStatus,
        staffNotes: initialStaffNotes?.trim() || undefined,
      });

      if (!res.success) {
        setErrorMsg(res.error || copy.transitionFailed);
        return;
      }

      setSuccessMsg(copy.statusUpdatedToast(nextStatus));
      router.refresh();
    });
  };

  const isConflict = status === 'Conflict' || !patientId;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
      <button
        type="button"
        onClick={() => setIsSummaryOpen((prev) => !prev)}
        aria-expanded={isSummaryOpen}
        aria-label={copy.staffNotesLabel}
        className="w-full flex items-center justify-between gap-2.5 text-start cursor-pointer rounded-xl px-1 py-0.5 hover:bg-slate-50/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C3B2B]/30"
      >
        <div className="flex items-center gap-2.5">
          <ClipboardCheck className="w-5 h-5 text-[#1C3B2B]" />
          <span className="text-sm md:text-base font-black text-slate-900">
            {copy.staffNotesLabel}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs px-3 py-1 text-slate-600 font-mono font-bold bg-slate-100 rounded-lg border border-slate-200 shadow-2xs">
            {copy.versionPrefix} {version}
          </span>
          <span className="w-7 h-7 rounded-lg bg-slate-100/90 border border-slate-200 flex items-center justify-center text-slate-600">
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isSummaryOpen ? 'rotate-180' : 'rotate-0'}`} />
          </span>
        </div>
      </button>

      {isSummaryOpen && (
        <CollectiveSectionAnalysisPanel
          assessmentId={assessmentId}
          version={version}
          analysisConfig={analysisConfig}
          schemaSections={schemaSections}
          allSectionsData={allSectionsData}
          vitals={vitals}
          canEditDoctorNotes={canEditDoctorNotes}
          locale={locale}
        />
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2.5">
          <AlertTriangle className="w-4.5 h-4.5 shrink-0 text-rose-600" />
          <span className="font-semibold">{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2.5">
          <CheckCircle2 className="w-4.5 h-4.5 shrink-0 text-emerald-600" />
          <span className="font-semibold">{successMsg}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {isConflict && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => setConflictOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs transition cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>{copy.resolveConflictButton}</span>
          </button>
        )}

        <button
          type="button"
          disabled={isPending || status === 'In_Review'}
          onClick={() => handleTransition('In_Review')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-extrabold shadow-2xs transition disabled:opacity-50 cursor-pointer"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ClipboardCheck className="w-3.5 h-3.5 text-amber-700" />}
          <span>{copy.markInReview}</span>
        </button>

        <button
          type="button"
          disabled={isPending || isConflict || status === 'Approved'}
          onClick={handleOpenApproveDiff}
          title={isConflict ? copy.resolveConflictPrompt : undefined}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1C3B2B] hover:bg-[#152e22] text-white text-xs font-black shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-[#E7C67A]" />}
          <span>{copy.approve}</span>
        </button>

        <button
          type="button"
          disabled={isPending || status === 'Archived'}
          onClick={() => handleTransition('Archived')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold transition disabled:opacity-40 cursor-pointer"
        >
          <Archive className="w-3.5 h-3.5 text-slate-500" />
          <span>{copy.archive}</span>
        </button>
      </div>

      <AssessmentProfileDiffDialog
        isOpen={diffOpen}
        onClose={() => setDiffOpen(false)}
        diffPreview={diffPreview}
        locale={locale}
        onApproveSuccess={() => {
          setSuccessMsg(copy.syncSuccessToast);
          router.refresh();
        }}
        onApproveAction={approveAndSyncAssessmentServerAction}
      />

      {isConflict && (
        <ConflictResolutionDialog
          isOpen={conflictOpen}
          onClose={() => setConflictOpen(false)}
          assessmentId={assessmentId}
          conflictReason={conflictReason || undefined}
          patientName={patientName || undefined}
          phone={patientPhone || undefined}
          locale={locale}
          onResolved={() => {
            setConflictOpen(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
