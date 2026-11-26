'use client';

import React from 'react';
import {
  Printer,
  X,
  Calendar,
  Clock,
  Activity,
  Sparkles,
  ShieldAlert,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getSymptomsCopy } from '@/copy/symptoms';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import {
  SymptomsComplaintSectionsSchema,
  type SymptomsComplaintSections,
} from '@/modules/assessments/domain/symptoms-complaint.types';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export interface PatientSymptomsDocumentModalProps {
  readonly assessment: PatientAssessmentLedgerEntry | null;
  readonly patientName?: string;
  readonly patientCode?: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly locale?: AdminUiLocale;
}

function getSeverityBadgeClass(severity: number | string | null | undefined): string {
  const num = typeof severity === 'number' ? severity : parseFloat(String(severity || '0'));
  if (isNaN(num) || num <= 0) return 'bg-slate-100 text-slate-700 border-slate-200';
  if (num <= 3) return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (num <= 6) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-800 border-rose-200 font-extrabold';
}

export function PatientSymptomsDocumentModal({
  assessment,
  patientName,
  patientCode,
  isOpen,
  onClose,
  locale = 'ar',
}: PatientSymptomsDocumentModalProps): React.ReactElement | null {
  const copy = getSymptomsCopy(locale);

  if (!isOpen || !assessment) return null;

  const rawChiefComplaints =
    assessment.sections?.chiefComplaints ||
    (assessment.sections as Record<string, unknown>)?.['chiefComplaints'];

  const parsedComplaints: SymptomsComplaintSections['chiefComplaints'] = (() => {
    try {
      if (rawChiefComplaints) {
        return SymptomsComplaintSectionsSchema.shape.chiefComplaints.parse(rawChiefComplaints);
      }
    } catch {
      // Fallback
    }
    return {
      items: [],
      totalReported: 0,
      patientGeneralRemarks: null,
    };
  })();

  const displayName = patientName || assessment.patientNameSubmitted || '—';
  const displayCode = patientCode || assessment.patientId || '—';
  const submittedDate = assessment.submittedAt
    ? String(assessment.submittedAt).slice(0, 10)
    : '—';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl my-8 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Action Bar (Screen Only) */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-rose-600" />
            <h3 className="text-sm font-bold text-slate-900">{copy.documentModal.title}</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg shadow-2xs transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{copy.documentModal.printReport}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition"
              title={copy.documentModal.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Document Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-slate-800 print:p-0 print:space-y-4">
          {/* Header Banner */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-rose-50 via-white to-slate-50 border border-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-slate-900">
                {copy.documentModal.patientTitle(displayName, displayCode)}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{copy.documentModal.submittedAt}: {submittedDate}</span>
                </span>
                <span>•</span>
                <span className="font-mono text-[11px] text-slate-500">
                  {copy.documentModal.externalId}: {assessment.externalSubmissionId || assessment.id}
                </span>
              </div>
            </div>
            <Badge variant="outline" className="self-start sm:self-auto font-bold bg-white text-xs px-2.5 py-1">
              {assessment.status}
            </Badge>
          </div>

          {/* Chief Complaints Cards */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {copy.pinnedCard.reportedComplaints} ({parsedComplaints.items.length})
            </h4>

            {parsedComplaints.items.length === 0 ? (
              <div className="py-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                {copy.table.emptyDescription}
              </div>
            ) : (
              parsedComplaints.items.map((complaint) => {
                const severityBadgeStyle = getSeverityBadgeClass(complaint.severity);
                return (
                  <Card key={complaint.order} className="border-slate-200/90 shadow-2xs overflow-hidden">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-rose-100 text-rose-800 font-black text-xs">
                            {complaint.order}
                          </span>
                          <h4 className="text-sm font-extrabold text-slate-900">
                            {complaint.symptom}
                          </h4>
                        </div>
                        {complaint.severity != null && (
                          <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold border ${severityBadgeStyle}`}>
                            {copy.table.severityBadge(complaint.severity)}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {complaint.duration && (
                          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 space-y-0.5">
                            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>{copy.pinnedCard.durationLabel}</span>
                            </div>
                            <div className="font-bold text-slate-800">{complaint.duration}</div>
                          </div>
                        )}

                        {complaint.aggravatingFactors && (
                          <div className="p-2.5 rounded-lg bg-rose-50/60 border border-rose-100 space-y-0.5">
                            <div className="text-[11px] font-bold text-rose-800 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3 text-rose-600" />
                              <span>{copy.pinnedCard.aggravatingLabel}</span>
                            </div>
                            <div className="font-semibold text-rose-950">{complaint.aggravatingFactors}</div>
                          </div>
                        )}

                        {complaint.relievingFactors && (
                          <div className="p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-100 space-y-0.5 sm:col-span-2">
                            <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-emerald-600" />
                              <span>{copy.pinnedCard.relievingLabel}</span>
                            </div>
                            <div className="font-semibold text-emerald-950">{complaint.relievingFactors}</div>
                          </div>
                        )}

                        {complaint.notes && (
                          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 space-y-0.5 sm:col-span-2">
                            <div className="text-[11px] font-semibold text-slate-500">
                              {copy.pinnedCard.notesLabel}
                            </div>
                            <div className="text-slate-800 italic">{complaint.notes}</div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          {/* General Remarks */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
            <h5 className="font-bold text-slate-800">{copy.documentModal.generalRemarks}:</h5>
            <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">
              {parsedComplaints.patientGeneralRemarks || copy.documentModal.noRemarks}
            </p>
          </div>

          {/* Staff Review Notes If Any */}
          {assessment.staffNotes && (
            <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 space-y-1 text-xs">
              <h5 className="font-bold text-amber-900">
                {locale === 'ar' ? 'ملاحظات الطبيب / فريق العمل:' : 'Staff Clinical Notes:'}
              </h5>
              <p className="text-amber-950 leading-relaxed whitespace-pre-wrap">
                {assessment.staffNotes}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
