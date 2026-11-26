'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Eye,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import { CARE_CONFIG } from '@/config/care';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { Badge } from '@/components/ui/badge';
import { DynamicFormSchemaRenderer } from '@/components/admin/assessments/dynamic';
import { extractFieldIconsFromSchema } from '@/modules/assessments/domain/field-icons';
import type { AssessmentFormDefinition } from '@/modules/assessments/domain/assessment.types';
import type { EnrichedAssessmentEntry } from './assessment-view-helpers';

export interface PatientAssessmentsCardsViewProps {
  readonly assessments: readonly EnrichedAssessmentEntry[];
  readonly formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>;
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

export function PatientAssessmentsCardsView({
  assessments,
  formCatalog,
  locale = 'ar',
  onArchiveToggle,
  isPending = false,
}: PatientAssessmentsCardsViewProps): React.ReactElement {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const profileCopy = getPatientProfileCopy(locale).subRoutes.assessments;

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      {assessments.map((entry) => {
        const isExpanded = Boolean(expandedIds[entry.id]);
        const fullReviewUrl = `${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(entry.id)}`;

        return (
          <article
            key={entry.id}
            className="bg-white rounded-2xl border border-slate-200/90 hover:border-emerald-200/80 shadow-xs hover:shadow-md transition-all overflow-hidden"
          >
            <div className="p-4 sm:p-5 space-y-4">
              {/* Header row */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0 shadow-2xs">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {entry.displayTitle}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          STATUS_STYLE[entry.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {entry.status}
                      </span>
                      <Badge variant="outline" className="text-[10px] font-bold text-slate-600 bg-slate-50">
                        {entry.formBadge}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
                      <span className="font-mono text-[11px] text-slate-600 font-semibold">
                        {entry.submittedAt}
                      </span>
                      {entry.appointmentId && (
                        <>
                          <span>•</span>
                          <span className="font-mono text-[11px] text-slate-600">
                            #{entry.appointmentId}
                          </span>
                        </>
                      )}
                      <span>•</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        #{entry.id.slice(0, 8)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(entry.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
                  >
                    <span>{isExpanded ? profileCopy.hideAnswersLabel : profileCopy.showAnswersLabel}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </button>

                  {onArchiveToggle && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onArchiveToggle(entry)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition disabled:opacity-50 ${
                        entry.status === 'Archived'
                          ? 'border-slate-200 hover:bg-slate-100 text-slate-700'
                          : 'border-slate-200 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800 text-slate-600'
                      }`}
                      title={entry.status === 'Archived' ? profileCopy.restoreLabel : profileCopy.archiveLabel}
                    >
                      {entry.status === 'Archived' ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                          <span>{profileCopy.restoreLabel}</span>
                        </>
                      ) : (
                        <>
                          <Archive className="w-3.5 h-3.5 text-slate-400" />
                          <span>{profileCopy.archiveLabel}</span>
                        </>
                      )}
                    </button>
                  )}

                  <Link
                    href={fullReviewUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C3B2B] hover:bg-[#12251B] text-white font-bold text-xs shadow-2xs transition"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#E7C67A]" />
                    <span>{profileCopy.viewReviewLabel}</span>
                  </Link>
                </div>
              </div>

              {/* Anthropometric Vitals Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50/70 p-3 rounded-xl border border-slate-200/70">
                {/* Weight */}
                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs space-y-0.5">
                  <span className="text-[10px] font-bold text-slate-500 block">
                    {copy.vitalsTrajectory.weightCurrent}
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-base font-black text-slate-900 font-mono">
                      {entry.vitals.weightKg != null ? entry.vitals.weightKg : '—'}
                    </span>
                    <span className="text-xs text-slate-500 font-bold">kg</span>
                    {entry.deltaPreviousKg != null && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 font-mono">
                        {profileCopy.deltaPrevLabel(entry.deltaPreviousKg)}
                      </span>
                    )}
                  </div>
                </div>

                {/* BMI */}
                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs space-y-0.5">
                  <span className="text-[10px] font-bold text-slate-500 block">
                    {copy.vitalsTrajectory.bmiTitle}
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-base font-black text-slate-900 font-mono">
                      {entry.vitals.bmi != null ? entry.vitals.bmi : '—'}
                    </span>
                    {entry.bmiClassification && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${entry.bmiClassification.badgeColorClass}`}
                      >
                        {entry.bmiClassification.label}
                      </span>
                    )}
                  </div>
                </div>

                {/* Target Weight or Height */}
                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs space-y-0.5">
                  <span className="text-[10px] font-bold text-slate-500 block">
                    {entry.targetWeightKg != null
                      ? copy.vitalsTrajectory.targetWeight
                      : (locale === 'en' ? 'Height' : 'الطول المسجل')}
                  </span>
                  <span className="text-xs font-bold text-slate-800 font-mono block pt-0.5">
                    {entry.targetWeightKg != null
                      ? `${entry.targetWeightKg} kg (${profileCopy.targetRemainingLabel(entry.remainingToTargetKg ?? 0)})`
                      : (entry.vitals.heightCm != null ? `${entry.vitals.heightCm} cm` : '—')}
                  </span>
                </div>

                {/* Reviewer / Doctor */}
                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs space-y-0.5">
                  <span className="text-[10px] font-bold text-slate-500 block">
                    {copy.peekDialog.doctor}
                  </span>
                  <div className="flex items-center gap-1 text-xs font-bold text-emerald-800 pt-0.5 truncate">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{entry.reviewedBy || '—'}</span>
                  </div>
                </div>
              </div>

              {/* Clinical Flags */}
              {entry.alertTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
                  <span className="font-bold text-slate-600 flex items-center gap-1 text-[11px]">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    <span>{copy.peekDialog.clinicalAlerts}:</span>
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

              {/* Staff Notes */}
              {entry.staffNotes && (
                <div className="text-xs text-slate-600 bg-amber-50/50 p-2.5 rounded-lg border border-amber-200/60">
                  <strong className="text-amber-900 font-semibold">{profileCopy.notesPrefix}</strong>{' '}
                  {entry.staffNotes}
                </div>
              )}

              {/* Expandable Questionnaire Answers */}
              {isExpanded && (
                <div className="pt-3 border-t border-slate-100 space-y-2.5 text-xs">
                  <h4 className="font-bold text-slate-800">
                    {copy.peekDialog.answersSummary}
                  </h4>
                  {entry.sections && Object.keys(entry.sections).length > 0 ? (
                    <DynamicFormSchemaRenderer
                      sections={formCatalog?.[entry.formId]?.formSchema?.sections ?? []}
                      allSectionsData={entry.sections}
                      rawUnmappedQuestions={entry.rawUnmappedQuestions}
                      vitals={entry.vitals as never}
                      submittedIdentity={{
                        patientName: entry.patientNameSubmitted,
                        patientPhone: entry.patientPhoneSubmitted,
                        patientEmail: entry.patientEmailSubmitted,
                      }}
                      locale={locale}
                      fieldIcons={extractFieldIconsFromSchema(formCatalog?.[entry.formId]?.formSchema)}
                    />
                  ) : (
                    <div className="text-slate-500 text-xs italic">
                      {copy.peekDialog.noAnswers}
                    </div>
                  )}
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
