'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  FileText,
  AlertTriangle,
  Eye,
  Activity,
  Sliders,
  Copy,
  Check,
  ExternalLink,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';
import type { CareAssessmentListItem } from '@/modules/care/domain/care-gateway.interface';
import { ConflictResolveButton } from '@/components/admin/assessments/ConflictResolveButton';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import { MessageDeliveryStatusBadge } from '@/components/communications/MessageDeliveryStatusBadge';
import { WhatsAppSendButton } from '@/components/communications/WhatsAppSendButton';
import { interpolateAssessmentPreviewMessage } from '@/lib/templates/render-client';
import { dispatchAssessmentFormAction } from '@/actions/care';

interface Props {
  assessments: CareAssessmentListItem[];
  title: string;
  subtitle: string;
  emptyMessage: string;
  basePath: string;
  activeStatus?: string;
  fetchError?: string | null;
}

type SortField = 'id' | 'assessmentName' | 'patient' | 'date' | 'vitals' | 'status';
type SortDirection = 'asc' | 'desc';

const STATUS_BADGES: Record<string, string> = {
  Sent_Awaiting: 'bg-purple-50 text-purple-700 border-purple-200',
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
  const { locale } = useSafeLocale();
  const isEn = locale === 'en';
  const copy = isEn ? assessmentsCopyEn : assessmentsCopyAr;
  const careCopy = isEn ? CARE_COPY.en : CARE_COPY.ar;

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, url?: string) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2500);
    } catch (err) {
      console.warn('Clipboard copy failed:', err);
    }
  };

  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'date' || field === 'vitals' ? 'desc' : 'asc');
    }
  };

  const sortedAssessments = useMemo(() => {
    if (!sortField) return assessments;

    return [...assessments].sort((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case 'id':
          comparison = (a.name || '').localeCompare(b.name || '');
          break;
        case 'assessmentName': {
          const nameA = a.assessment_name || a.formId || '';
          const nameB = b.assessment_name || b.formId || '';
          comparison = nameA.localeCompare(nameB);
          break;
        }
        case 'patient': {
          const patientA = a.patientName || a.patient || '';
          const patientB = b.patientName || b.patient || '';
          comparison = patientA.localeCompare(patientB);
          break;
        }
        case 'date': {
          const dateA = a.assessment_date || '';
          const dateB = b.assessment_date || '';
          comparison = dateA.localeCompare(dateB);
          break;
        }
        case 'vitals': {
          const valA = a.weight_kg ?? a.bmi ?? -1;
          const valB = b.weight_kg ?? b.bmi ?? -1;
          comparison = valA - valB;
          break;
        }
        case 'status':
          comparison = (a.status || '').localeCompare(b.status || '');
          break;
        default:
          comparison = 0;
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [assessments, sortField, sortDirection]);

  const renderSortHeader = (field: SortField, label: string, extraClass = '') => {
    const isActive = sortField === field;
    return (
      <th
        scope="col"
        aria-sort={isActive ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
        className={`p-3 font-semibold ${extraClass}`}
      >
        <button
          type="button"
          onClick={() => handleSort(field)}
          className="group inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer select-none text-xs font-semibold"
        >
          <span>{label}</span>
          <span className="shrink-0 transition-opacity">
            {isActive ? (
              sortDirection === 'asc' ? (
                <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <ArrowDown className="w-3.5 h-3.5 text-emerald-600" />
              )
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-60 group-hover:opacity-100" />
            )}
          </span>
        </button>
      </th>
    );
  };

  const awaitingCount = assessments.filter(
    (a) => a.status === 'Sent_Awaiting' || a.isDispatchedAwaiting
  ).length;
  const conflictCount = assessments.filter((a) => a.status === 'Conflict').length;

  const statuses = [
    { key: 'all', label: copy.queue.filters.all },
    {
      key: 'Sent_Awaiting',
      label:
        awaitingCount > 0
          ? `${copy.queue.filters.sentAwaiting} (${awaitingCount})`
          : copy.queue.filters.sentAwaiting,
    },
    { key: 'Submitted', label: copy.queue.filters.submitted },
    { key: 'In_Review', label: copy.queue.filters.inReview },
    {
      key: 'Conflict',
      label:
        conflictCount > 0
          ? `${copy.queue.filters.conflict} (${conflictCount})`
          : copy.queue.filters.conflict,
    },
    { key: 'Approved', label: copy.queue.filters.approved },
  ];

  const detailBasePath = CARE_CONFIG.routes.online.assessments;

  return (
    <div className="space-y-4">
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
          <span>{copy.settings.headerTitle}</span>
        </Link>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
          <div>
            <div className="font-bold">{careCopy.errors.fetchFailed}</div>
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
          <table className="w-full text-start text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                {renderSortHeader('id', copy.queue.table.id, 'w-28 sm:w-32 max-w-[130px] whitespace-nowrap')}
                {renderSortHeader('assessmentName', copy.queue.table.assessmentName, 'min-w-[140px] max-w-[200px]')}
                {renderSortHeader('patient', copy.queue.table.patient)}
                {renderSortHeader('date', copy.queue.table.date)}
                {renderSortHeader('vitals', copy.queue.table.vitals)}
                {renderSortHeader('status', copy.queue.table.status)}
                <th className="p-3 font-semibold text-end">
                  {copy.queue.table.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedAssessments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                sortedAssessments.map((item) => {
                  const hasAlerts = Boolean(
                    item.clinicalFlags?.hasChronicDiseases ||
                      item.clinicalFlags?.hasMedications ||
                      item.clinicalFlags?.hasAllergies ||
                      item.clinicalFlags?.isPregnantOrLactating
                  );

                  const isAwaiting = Boolean(item.isDispatchedAwaiting);

                  return (
                    <tr key={item.name} className="hover:bg-slate-50/80 transition">
                      <td className="p-3 w-28 sm:w-32 max-w-[130px] font-bold text-slate-900">
                        <div className="flex items-center gap-1.5" title={item.name}>
                          <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-mono text-[11px] truncate">
                            {item.name.length > 13 ? `${item.name.slice(0, 8)}...` : item.name}
                          </span>
                        </div>
                        {item.appointment && (
                          <span
                            className="block text-[10px] text-slate-400 font-mono mt-0.5 truncate"
                            title={item.appointment}
                          >
                            {item.appointment}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-slate-800">
                        <div
                          className="font-medium text-xs max-w-[180px] truncate"
                          title={item.assessment_name || item.formId || '-'}
                        >
                          {item.assessment_name || item.formId || '-'}
                        </div>
                        {item.formId && item.assessment_name && item.assessment_name !== item.formId && (
                          <span
                            className="block text-[10px] text-slate-400 font-mono mt-0.5 truncate"
                            title={item.formId}
                          >
                            {item.formId}
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-semibold text-slate-800">
                        {item.patient ? (
                          <div>
                            <PatientProfileLink
                              patientId={item.patient}
                              patientName={item.patientName || item.patient}
                              patientPhone={item.patientPhone}
                              className="font-semibold text-slate-800"
                            />
                            {item.patientPhone && (
                              <span className="block text-[10px] text-slate-500 font-mono text-start" dir="ltr">
                                {item.patientPhone}
                              </span>
                            )}
                            <span className="block text-[10px] text-slate-400 font-mono">
                              {item.patient}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="text-rose-600 font-bold inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              <span>
                                {item.patientName || (isEn ? 'Unlinked (Conflict)' : 'غير مرتبط (تعارض)')}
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
                      <td className="p-3 text-slate-600 font-mono">
                        {item.assessment_date || '-'}
                      </td>
                      <td className="p-3 text-slate-700 space-y-1">
                        {isAwaiting ? (
                          <span className="text-slate-400 italic text-[11px]">
                            {copy.queue.table.awaitingBadge}
                          </span>
                        ) : item.weight_kg ? (
                          <span className="inline-flex items-center gap-1">
                            <Activity className="w-3.5 h-3.5 text-emerald-600" />
                            <span>
                              {item.weight_kg} {isEn ? 'kg' : 'كجم'} / BMI {item.bmi || '-'}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                        {hasAlerts && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                            {isEn ? 'Medical Alert' : 'تنبيه طبي'}
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            STATUS_BADGES[item.status] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {item.status === 'Sent_Awaiting'
                            ? copy.queue.filters.sentAwaiting
                            : item.status}
                        </span>
                        {!isAwaiting &&
                          ((item.recommendationDispatch &&
                            item.recommendationDispatch.attemptCount > 0) ||
                            item.hasPublicRecommendations) && (
                            <div className="mt-1">
                              <MessageDeliveryStatusBadge
                                status={item.recommendationDispatch?.status ?? 'not_sent'}
                                isOutdated={item.recommendationDispatch?.isOutdated ?? false}
                                size="xs"
                                locale={locale === 'en' ? 'en' : 'ar'}
                              />
                            </div>
                          )}
                        {item.reviewedBy && (
                          <span
                            className="block text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-[130px]"
                            title={item.reviewedBy}
                          >
                            {copy.queue.table.reviewer}:{' '}
                            {item.reviewedBy.split('@')[0]}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-end">
                        {isAwaiting ? (
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {item.assessmentUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(item.name, item.assessmentUrl)}
                                  className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
                                  title={copy.queue.table.copyUrl}
                                >
                                  {copiedId === item.name ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" />
                                      <span className="text-emerald-700">
                                        {copy.queue.table.copied}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3 text-slate-500" />
                                      <span>{copy.queue.table.copyUrl}</span>
                                    </>
                                  )}
                                </button>

                                <a
                                  href={item.assessmentUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition"
                                  title={copy.queue.table.openForm}
                                >
                                  <ExternalLink className="w-3 h-3 text-slate-400" />
                                  <span>{copy.queue.table.openForm}</span>
                                </a>
                              </>
                            )}

                            {item.patientPhone && (
                              <WhatsAppSendButton
                                phone={item.patientPhone}
                                message={() =>
                                  interpolateAssessmentPreviewMessage({
                                    templateBody: isEn
                                      ? item.dispatchMessageEn
                                      : item.dispatchMessageAr,
                                    patientName: item.patientName || '',
                                    salutation: isEn
                                      ? item.patientSalutationEn
                                      : item.patientSalutationAr,
                                    formTitle: isEn
                                      ? item.formTitleEn || item.assessment_name
                                      : item.formTitleAr || item.assessment_name,
                                    assessmentUrl: item.assessmentUrl || '',
                                    locale: isEn ? 'en' : 'ar',
                                  })
                                }
                                onAutoSend={async () => {
                                  if (!item.appointment || !item.formId) {
                                    return {
                                      success: false,
                                      error: isEn
                                        ? 'Incomplete appointment details'
                                        : 'بيانات الموعد غير مكتملة',
                                    };
                                  }
                                  const res = await dispatchAssessmentFormAction({
                                    appointmentId: item.appointment,
                                    formId: item.formId,
                                    channel: 'whatsapp',
                                    forceResend: true,
                                  });
                                  return { success: res.success, error: res.error };
                                }}
                                size="sm"
                                shape="default"
                                label={copy.queue.table.sendWhatsApp}
                                locale={isEn ? 'en' : 'ar'}
                                className="h-7 text-xs shadow-2xs"
                              />
                            )}
                          </div>
                        ) : (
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
                              <span>{copy.queue.table.view}</span>
                            </Link>
                          </div>
                        )}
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
