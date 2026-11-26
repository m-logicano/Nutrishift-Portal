'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, ChevronRight } from 'lucide-react';
import { CARE_CONFIG } from '@/config/care';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { EnrichedAssessmentEntry } from './assessment-view-helpers';

export interface PatientAssessmentsJourneyViewProps {
  readonly assessments: readonly EnrichedAssessmentEntry[];
  readonly locale?: AdminUiLocale;
}

export function PatientAssessmentsJourneyView({
  assessments,
  locale = 'ar',
}: PatientAssessmentsJourneyViewProps): React.ReactElement {
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const profileCopy = getPatientProfileCopy(locale).subRoutes.assessments;

  // Latest is index 0 (descending), baseline is the last item
  const latestEntry = assessments[0];
  const baselineEntry = assessments[assessments.length - 1];
  const totalDeltaKg = latestEntry?.deltaBaselineKg ?? null;

  return (
    <div className="space-y-6">
      {/* Transformation Highlight Strip */}
      {assessments.length > 1 && latestEntry && baselineEntry && (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-white p-4 rounded-2xl border border-emerald-200/80 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="bg-white p-2.5 rounded-xl border border-emerald-200 shadow-2xs font-mono text-center">
                <span className="text-[10px] text-slate-400 block font-bold">
                  {copy.vitalsTrajectory.weightBaseline}
                </span>
                <span className="text-sm font-black text-slate-700">
                  {baselineEntry.vitals.weightKg != null ? `${baselineEntry.vitals.weightKg} kg` : '—'}
                </span>
              </div>

              <span className="text-slate-400 font-bold">→</span>

              <div className="bg-white p-2.5 rounded-xl border border-emerald-300 shadow-2xs font-mono text-center">
                <span className="text-[10px] text-emerald-800 block font-bold">
                  {copy.vitalsTrajectory.weightCurrent}
                </span>
                <span className="text-sm font-black text-emerald-900">
                  {latestEntry.vitals.weightKg != null ? `${latestEntry.vitals.weightKg} kg` : '—'}
                </span>
              </div>
            </div>

            {totalDeltaKg != null && (
              <div className="flex items-center gap-2">
                <div className="px-3 py-1.5 bg-[#1C3B2B] text-white rounded-xl font-mono text-xs font-extrabold flex items-center gap-1 shadow-2xs">
                  {totalDeltaKg < 0 ? (
                    <ArrowDownRight className="w-4 h-4 text-[#E7C67A]" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4 text-rose-300" />
                  )}
                  <span>{profileCopy.deltaBaselineLabel(totalDeltaKg)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Chronological Milestone Timeline */}
      <div className="relative border-s-2 border-emerald-200 ms-4 space-y-6">
        {assessments.map((entry, index) => {
          const milestoneNumber = assessments.length - index;
          const fullReviewUrl = `${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(entry.id)}`;

          return (
            <div key={entry.id} className="relative ps-6 group">
              {/* Timeline marker */}
              <div className="absolute -start-[11px] top-1.5 w-5 h-5 rounded-full bg-white border-4 border-emerald-600 shadow-xs flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 hover:border-emerald-200 p-4 sm:p-5 shadow-xs space-y-3 transition-all">
                {/* Node Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[11px] font-extrabold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 inline-block mb-1">
                      {profileCopy.milestonePrefix} {milestoneNumber}
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {entry.displayTitle}
                    </h3>
                  </div>

                  <div className="text-start sm:text-end font-mono text-xs text-slate-500">
                    <span className="font-bold text-slate-800 block">{entry.submittedAt}</span>
                    {entry.appointmentId && <span>#{entry.appointmentId}</span>}
                  </div>
                </div>

                {/* Anthropometric Mini Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 font-mono">
                    <span className="text-slate-500 text-[10px] block">
                      {copy.vitalsTrajectory.weightCurrent}
                    </span>
                    <span className="font-black text-slate-900 text-sm">
                      {entry.vitals.weightKg != null ? `${entry.vitals.weightKg} kg` : '—'}
                    </span>
                    {entry.deltaPreviousKg != null && (
                      <span className="text-emerald-700 font-bold text-[10px] block">
                        ({profileCopy.deltaPrevLabel(entry.deltaPreviousKg)})
                      </span>
                    )}
                  </div>

                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 font-mono">
                    <span className="text-slate-500 text-[10px] block">
                      {copy.vitalsTrajectory.bmiTitle}
                    </span>
                    <span className="font-black text-slate-900 text-sm">
                      {entry.vitals.bmi != null ? entry.vitals.bmi : '—'}
                    </span>
                    {entry.bmiClassification && (
                      <span className="text-slate-600 text-[10px] font-bold block truncate">
                        {entry.bmiClassification.label}
                      </span>
                    )}
                  </div>

                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <span className="text-slate-500 text-[10px] block">
                      {copy.peekDialog.doctor}
                    </span>
                    <span className="font-bold text-emerald-800 text-xs block truncate pt-0.5">
                      {entry.reviewedBy || '—'}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <span className="text-slate-500 text-[10px] block">
                      {copy.queue.table.status}
                    </span>
                    <span className="font-bold text-slate-700 text-xs block pt-0.5">
                      {entry.status}
                    </span>
                  </div>
                </div>

                {/* Clinical Notes Speech Bubble */}
                {entry.staffNotes && (
                  <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/70 text-xs text-slate-700 space-y-1">
                    <span className="font-bold text-amber-900 block">
                      {profileCopy.notesPrefix}
                    </span>
                    <p className="leading-relaxed font-medium">{entry.staffNotes}</p>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                  <span className="text-slate-400 font-mono text-[11px]">
                    #{entry.id.slice(0, 8)}
                  </span>
                  <Link
                    href={fullReviewUrl}
                    className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:text-emerald-950 transition"
                  >
                    <span>{profileCopy.viewReviewLabel}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
