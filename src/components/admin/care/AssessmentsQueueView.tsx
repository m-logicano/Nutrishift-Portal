import React from 'react';
import Link from 'next/link';
import { FileText, AlertTriangle, Eye, Activity, Sliders } from 'lucide-react';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';
import type { CareAssessmentListItem } from '@/modules/care/domain/care-gateway.interface';
import { ConflictResolveButton } from '@/components/admin/assessments/ConflictResolveButton';

interface Props {
  assessments: CareAssessmentListItem[];
  title: string;
  subtitle: string;
  emptyMessage: string;
  basePath: string;
  activeStatus?: string;
  fetchError?: string | null;
}

const STATUS_BADGES: Record<string, string> = {
  Submitted: 'bg-sky-50 text-sky-700 border-sky-200',
  In_Review: 'bg-amber-50 text-amber-800 border-amber-200',
  Conflict: 'bg-rose-50 text-rose-700 border-rose-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Archived: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function AssessmentsQueueView({
  assessments,
  title,
  subtitle,
  emptyMessage,
  basePath,
  activeStatus,
  fetchError,
}: Props) {
  const conflictCount = assessments.filter((a) => a.status === 'Conflict').length;
  const statuses = [
    { key: 'all', label: assessmentsCopyAr.queue.filters.all },
    { key: 'Submitted', label: assessmentsCopyAr.queue.filters.submitted },
    { key: 'In_Review', label: assessmentsCopyAr.queue.filters.inReview },
    {
      key: 'Conflict',
      label:
        conflictCount > 0
          ? `${assessmentsCopyAr.queue.filters.conflict} (${conflictCount})`
          : assessmentsCopyAr.queue.filters.conflict,
    },
    { key: 'Approved', label: assessmentsCopyAr.queue.filters.approved },
  ];

  const detailBasePath = CARE_CONFIG.routes.online.assessments;

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <p className="text-slate-500 text-sm">{subtitle}</p>
        </div>

        <Link
          href="/admin/settings/assessments/forms"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 hover:border-purple-300 transition text-xs font-semibold shadow-2xs self-start sm:self-auto"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>{assessmentsCopyAr.settings.headerTitle}</span>
        </Link>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
          <div>
            <div className="font-bold">{CARE_COPY.ar.errors.fetchFailed}</div>
            <div className="text-xs text-rose-700 mt-0.5">{fetchError}</div>
          </div>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-200">
        {statuses.map((s) => {
          const active = (!activeStatus && s.key === 'all') || activeStatus === s.key;
          return (
            <Link
              key={s.key}
              href={s.key === 'all' ? basePath : `${basePath}?status=${s.key}`}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition border ${
                active
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border-slate-200'
              }`}
            >
              {s.label}
            </Link>
          );
        })}
      </div>

      {/* Assessments Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4 font-semibold">{assessmentsCopyAr.queue.table.id}</th>
                <th className="p-4 font-semibold">{assessmentsCopyAr.queue.table.patient}</th>
                <th className="p-4 font-semibold">{assessmentsCopyAr.queue.table.date}</th>
                <th className="p-4 font-semibold">{assessmentsCopyAr.queue.table.vitals}</th>
                <th className="p-4 font-semibold">{assessmentsCopyAr.queue.table.status}</th>
                <th className="p-4 font-semibold text-left">
                  {assessmentsCopyAr.queue.table.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assessments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                assessments.map((item) => {
                  const hasAlerts = Boolean(
                    item.clinicalFlags?.hasChronicDiseases ||
                      item.clinicalFlags?.hasMedications ||
                      item.clinicalFlags?.hasAllergies ||
                      item.clinicalFlags?.isPregnantOrLactating
                  );

                  return (
                    <tr key={item.name} className="hover:bg-slate-50/80 transition">
                      <td className="p-4 font-bold text-slate-900">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="font-mono text-[11px]">{item.name}</span>
                        </div>
                      </td>
                      <td className="p-4 font-semibold text-slate-800">
                        {item.patient ? (
                          <div>
                            <span>{item.patientName || item.patient}</span>
                            <span className="block text-[10px] text-slate-400 font-mono">
                              {item.patient}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="text-rose-600 font-bold inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              <span>
                                {item.patientName || 'غير مرتبط (تعارض)'}
                              </span>
                            </span>
                            {item.conflictReason && (
                              <span className="block text-[10px] font-mono text-rose-500">
                                {item.conflictReason}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-slate-600 font-mono">
                        {item.assessment_date || '-'}
                      </td>
                      <td className="p-4 text-slate-700 space-y-1">
                        {item.weight_kg ? (
                          <span className="inline-flex items-center gap-1">
                            <Activity className="w-3.5 h-3.5 text-emerald-600" />
                            <span>
                              {item.weight_kg} كجم / BMI {item.bmi || '-'}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                        {hasAlerts && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                            تنبيه طبي
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            STATUS_BADGES[item.status] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="p-4 text-left">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {item.status === 'Conflict' && (
                            <ConflictResolveButton
                              assessmentId={item.name}
                              conflictReason={item.conflictReason}
                              patientName={item.patientName}
                              patientPhone={item.patientPhone}
                            />
                          )}
                          <Link
                            href={`${detailBasePath}/${encodeURIComponent(item.name)}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{assessmentsCopyAr.queue.table.view}</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
