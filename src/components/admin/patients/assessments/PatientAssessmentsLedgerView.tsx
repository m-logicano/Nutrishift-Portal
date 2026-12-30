'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Archive, Eye, ExternalLink, RotateCcw } from 'lucide-react';
import { CARE_CONFIG } from '@/config/care';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { formatDateDDMMYYYY } from '@/lib/formatters/date';
import { MessageDeliveryStatusBadge } from '@/components/communications/MessageDeliveryStatusBadge';
import { AssessmentPeekDialog } from './AssessmentPeekDialog';
import type { EnrichedAssessmentEntry } from './assessment-view-helpers';

export interface PatientAssessmentsLedgerViewProps {
  readonly assessments: readonly EnrichedAssessmentEntry[];
  readonly locale?: AdminUiLocale;
  readonly onArchiveToggle?: (entry: EnrichedAssessmentEntry) => void;
  readonly isPending?: boolean;
}

const STATUS_STYLE: Readonly<Record<string, string>> = {
  Submitted: 'bg-sky-50 text-sky-700 border-sky-200',
  In_Review: 'bg-amber-50 text-amber-800 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Archived: 'bg-slate-100 text-slate-600 border-slate-200',
  Conflict: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function PatientAssessmentsLedgerView({
  assessments,
  locale = 'ar',
  onArchiveToggle,
  isPending = false,
}: PatientAssessmentsLedgerViewProps): React.ReactElement {
  const [peekAssessment, setPeekAssessment] = useState<EnrichedAssessmentEntry | null>(null);
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const profileCopy = getPatientProfileCopy(locale).subRoutes.assessments;

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 text-slate-600 font-bold border-b border-slate-200">
                <th className="py-3 px-4 font-extrabold text-slate-900">
                  {locale === 'en' ? 'Assessment & Form' : 'الاستمارة ونوع التقييم'}
                </th>
                <th className="py-3 px-3">
                  {locale === 'en' ? 'Date & Visit' : 'التاريخ والموعد'}
                </th>
                <th className="py-3 px-3">
                  {copy.vitalsTrajectory.weightCurrent}
                </th>
                <th className="py-3 px-3">
                  {copy.vitalsTrajectory.bmiTitle}
                </th>
                <th className="py-3 px-3">
                  {copy.peekDialog.clinicalAlerts}
                </th>
                <th className="py-3 px-3">
                  {copy.peekDialog.doctor}
                </th>
                <th className="py-3 px-4 text-center">
                  {copy.queue.table.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assessments.map((entry) => {
                const fullReviewUrl = `${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(entry.id)}`;

                return (
                  <tr key={entry.id} className="hover:bg-slate-50/60 transition-colors">
                    {/* Form & Title */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <span className="font-extrabold text-slate-900 block text-xs">
                          {entry.displayTitle}
                        </span>
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span className="font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                            #{entry.id.slice(0, 8)}
                          </span>
                          <span className="text-slate-600 font-semibold">{entry.formBadge}</span>
                        </div>
                      </div>
                    </td>

                    {/* Date & Appointment */}
                    <td className="py-3.5 px-3 text-[11px]">
                      <span className="text-slate-800 font-mono font-semibold block">
                        {entry.submittedAt}
                      </span>
                      {entry.linkedAppointment ? (
                        <div className="mt-1 space-y-0.5 text-[10px] text-slate-600">
                          <span className="font-mono font-bold text-[#1C3B2B] block">
                            #{entry.linkedAppointment.id}
                            {entry.linkedAppointment.date
                              ? ` • ${formatDateDDMMYYYY(entry.linkedAppointment.date)}`
                              : ''}
                          </span>
                          <span className="block truncate max-w-[170px]">
                            {entry.linkedAppointment.appointmentType || copy.appointment.defaultType}
                            {entry.linkedAppointment.practitionerName
                              ? ` • ${entry.linkedAppointment.practitionerName}`
                              : ''}
                          </span>
                        </div>
                      ) : (
                        entry.appointmentId && (
                          <span className="text-slate-500 font-mono text-[10px]">
                            #{entry.appointmentId}
                          </span>
                        )
                      )}
                    </td>

                    {/* Weight & Trend */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1 font-mono text-xs">
                        <span className="font-extrabold text-slate-900">
                          {entry.vitals.weightKg != null ? `${entry.vitals.weightKg} kg` : '—'}
                        </span>
                        {entry.deltaPreviousKg != null && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200">
                            {profileCopy.deltaPrevLabel(entry.deltaPreviousKg)}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* BMI */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-800">
                          {entry.vitals.bmi != null ? entry.vitals.bmi : '—'}
                        </span>
                        {entry.bmiClassification && (
                          <span
                            className={`w-2 h-2 rounded-full ${entry.bmiClassification.dotColorClass}`}
                            title={entry.bmiClassification.label}
                          />
                        )}
                      </div>
                      {entry.bmiClassification && (
                        <span className="text-[10px] text-slate-500 block truncate max-w-[120px]">
                          {entry.bmiClassification.label}
                        </span>
                      )}
                    </td>

                    {/* Clinical Alerts */}
                    <td className="py-3.5 px-3">
                      {entry.alertTags.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-[160px]">
                          {entry.alertTags.slice(0, 2).map((tag, idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 truncate max-w-[150px]"
                            >
                              {tag}
                            </span>
                          ))}
                          {entry.alertTags.length > 2 && (
                            <span className="text-[10px] text-slate-500 font-bold">
                              +{entry.alertTags.length - 2}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[10px]">—</span>
                      )}
                    </td>

                    {/* Reviewer & Status */}
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          STATUS_STYLE[entry.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {entry.status}
                      </span>
                      {((entry.recommendationDispatch &&
                        entry.recommendationDispatch.attemptCount > 0) ||
                        Boolean(entry.publicRecommendations?.trim())) && (
                        <div className="pt-1">
                          <MessageDeliveryStatusBadge
                            status={entry.recommendationDispatch?.status ?? 'not_sent'}
                            isOutdated={entry.recommendationDispatch?.isOutdated ?? false}
                            size="xs"
                            locale={locale}
                          />
                        </div>
                      )}
                      {entry.reviewedBy && (
                        <span className="text-[10px] text-slate-500 block pt-0.5 truncate max-w-[100px]">
                          {entry.reviewedBy}
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPeekAssessment(entry)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition"
                          title={profileCopy.peekActionLabel}
                        >
                          <Eye className="w-3.5 h-3.5 text-[#1C3B2B]" />
                        </button>
                        {onArchiveToggle && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => onArchiveToggle(entry)}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition disabled:opacity-50"
                            title={entry.status === 'Archived' ? profileCopy.restoreLabel : profileCopy.archiveLabel}
                          >
                            {entry.status === 'Archived' ? (
                              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                            ) : (
                              <Archive className="w-3.5 h-3.5 text-slate-400 hover:text-amber-600" />
                            )}
                          </button>
                        )}
                        <Link
                          href={fullReviewUrl}
                          className="p-1.5 rounded-lg bg-[#1C3B2B] hover:bg-[#12251B] text-white transition"
                          title={profileCopy.fullReviewLabel}
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#E7C67A]" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <AssessmentPeekDialog
        assessment={peekAssessment}
        open={Boolean(peekAssessment)}
        onOpenChange={(open) => {
          if (!open) setPeekAssessment(null);
        }}
        locale={locale}
      />
    </>
  );
}
