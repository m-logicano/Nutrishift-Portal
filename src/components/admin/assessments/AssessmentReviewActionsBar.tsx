'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ClipboardCheck, Archive, Loader2, ShieldAlert } from 'lucide-react';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { transitionAssessmentStatusAction } from '@/actions/online-care';
import { ConflictResolutionDialog } from './ConflictResolutionDialog';

export interface AssessmentReviewActionsBarProps {
  readonly assessmentId: string;
  readonly status: string;
  readonly version: number;
  readonly patientId?: string | null;
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
  readonly conflictReason?: string | null;
  readonly initialStaffNotes?: string | null;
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
}: AssessmentReviewActionsBarProps): React.ReactElement {
  const router = useRouter();
  const [staffNotes, setStaffNotes] = useState(initialStaffNotes ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleTransition = (nextStatus: 'In_Review' | 'Approved' | 'Archived') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await transitionAssessmentStatusAction({
        assessmentId,
        expectedVersion: version,
        nextStatus,
        staffNotes: staffNotes.trim() || undefined,
      });

      if (!res.success) {
        setErrorMsg(res.error || 'تعذر تحديث حالة التقييم');
        return;
      }

      setSuccessMsg(`تم تحديث حالة التقييم إلى ${nextStatus}`);
      router.refresh();
    });
  };

  const isConflict = status === 'Conflict' || !patientId;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-200">
          {assessmentsCopyAr.review.staffNotesLabel}
        </span>
        <span className="text-[11px] text-slate-400 font-mono">
          {assessmentsCopyAr.review.versionPrefix} {version}
        </span>
      </div>

      <textarea
        rows={2}
        maxLength={ASSESSMENT_CONFIG.review.maxStaffNotesLength}
        value={staffNotes}
        onChange={(e) => setStaffNotes(e.target.value)}
        placeholder={assessmentsCopyAr.review.staffNotesPlaceholder}
        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-xs outline-none focus:border-emerald-500 resize-none"
      />

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
          {successMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {isConflict && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => setConflictOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>{assessmentsCopyAr.review.resolveConflictButton}</span>
          </button>
        )}

        <button
          type="button"
          disabled={isPending || status === 'In_Review'}
          onClick={() => handleTransition('In_Review')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 text-xs font-bold transition disabled:opacity-50"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ClipboardCheck className="w-3.5 h-3.5" />}
          <span>{assessmentsCopyAr.review.markInReview}</span>
        </button>

        <button
          type="button"
          disabled={isPending || isConflict || status === 'Approved'}
          onClick={() => handleTransition('Approved')}
          title={isConflict ? assessmentsCopyAr.review.resolveConflictPrompt : undefined}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
          <span>{assessmentsCopyAr.review.approve}</span>
        </button>

        <button
          type="button"
          disabled={isPending || status === 'Archived'}
          onClick={() => handleTransition('Archived')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition disabled:opacity-40"
        >
          <Archive className="w-3.5 h-3.5" />
          <span>{assessmentsCopyAr.review.archive}</span>
        </button>
      </div>

      {isConflict && (
        <ConflictResolutionDialog
          isOpen={conflictOpen}
          onClose={() => setConflictOpen(false)}
          assessmentId={assessmentId}
          conflictReason={conflictReason || undefined}
          patientName={patientName || undefined}
          phone={patientPhone || undefined}
          onResolved={() => {
            setConflictOpen(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
