'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { CARE_CONFIG } from '@/config/care';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AssessmentAppointmentBadge } from './AssessmentAppointmentBadge';
import type { EnrichedAssessmentEntry } from './assessment-view-helpers';

export interface AssessmentPeekDialogProps {
  readonly assessment: EnrichedAssessmentEntry | null;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly locale?: AdminUiLocale;
}

const STATUS_STYLE: Readonly<Record<string, string>> = {
  Submitted: 'bg-sky-50 text-sky-700 border-sky-200',
  In_Review: 'bg-amber-50 text-amber-800 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Archived: 'bg-slate-100 text-slate-600 border-slate-200',
  Conflict: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function AssessmentPeekDialog({
  assessment,
  open,
  onOpenChange,
  locale = 'ar',
}: AssessmentPeekDialogProps): React.ReactElement | null {
  if (!assessment) return null;

  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const peekCopy = copy.peekDialog;
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  const fullReviewUrl = `${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(assessment.id)}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        className="sm:max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border-slate-200 p-6 shadow-xl"
      >
        <DialogHeader className="space-y-2 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-extrabold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
              #{assessment.id.slice(0, 8)}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                STATUS_STYLE[assessment.status] || 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {assessment.status}
            </span>
            <Badge variant="outline" className="text-[11px] font-bold text-slate-600 bg-slate-50">
              {assessment.formBadge}
            </Badge>
          </div>
          <DialogTitle className="text-base font-extrabold text-[#1C3B2B]">
            {assessment.displayTitle}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {peekCopy.submittedAt}{' '}
            <strong className="text-slate-700 font-mono">{assessment.submittedAt}</strong>
            {assessment.appointmentId && ` • #${assessment.appointmentId}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          <AssessmentAppointmentBadge
            appointmentId={assessment.appointmentId}
            linkedAppointment={assessment.linkedAppointment}
            locale={locale}
            variant="compact"
          />

          {/* Vitals Summary Card */}
          <div className="rounded-xl bg-slate-50/80 p-3.5 border border-slate-200/80 space-y-2">
            <span className="font-bold text-slate-700 block">{peekCopy.vitalsSummary}</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
              <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-[10px] text-slate-400 block font-semibold">
                  {copy.vitalsTrajectory.weightCurrent}
                </span>
                <span className="text-sm font-black text-slate-900 font-mono">
                  {assessment.vitals.weightKg != null ? `${assessment.vitals.weightKg} kg` : '—'}
                </span>
                {assessment.deltaPreviousKg != null && (
                  <span className="text-[10px] text-emerald-700 font-bold block">
                    {copy.vitalsTrajectory.deltaFromPrevious(assessment.deltaPreviousKg)}
                  </span>
                )}
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-[10px] text-slate-400 block font-semibold">
                  {copy.vitalsTrajectory.bmiTitle}
                </span>
                <span className="text-sm font-black text-slate-900 font-mono">
                  {assessment.vitals.bmi != null ? assessment.vitals.bmi : '—'}
                </span>
                {assessment.bmiClassification && (
                  <span className="text-[10px] font-bold text-amber-800 block">
                    {assessment.bmiClassification.label}
                  </span>
                )}
              </div>
              <div className="col-span-2 sm:col-span-1 bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-[10px] text-slate-400 block font-semibold">
                  {peekCopy.doctor}
                </span>
                <span className="text-xs font-bold text-emerald-800 block truncate">
                  {assessment.reviewedBy || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Clinical Alerts Strip */}
          {assessment.alertTags.length > 0 && (
            <div className="space-y-1.5">
              <span className="font-bold text-slate-700 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                {peekCopy.clinicalAlerts}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {assessment.alertTags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-0.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 font-bold text-[11px]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Notes and Responses */}
          {assessment.staffNotes && (
            <div className="rounded-xl bg-amber-50/60 border border-amber-200/80 p-3 space-y-1">
              <span className="font-bold text-amber-900 block">
                {copy.review.staffNotesLabel}
              </span>
              <p className="text-slate-700 leading-relaxed font-medium">
                {assessment.staffNotes}
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-row items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs font-bold"
          >
            {peekCopy.close}
          </Button>
          <Link
            href={fullReviewUrl}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] text-white font-bold text-xs shadow-xs transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#E7C67A]" />
            <span>{peekCopy.fullReview}</span>
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
