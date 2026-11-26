'use client';

import React, { useMemo, useState } from 'react';
import { Activity, FileText, Pin, Search } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { getSymptomsCopy } from '@/copy/symptoms';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import {
  SymptomsComplaintSectionsSchema,
  type SymptomsComplaintSections,
} from '@/modules/assessments/domain/symptoms-complaint.types';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PatientSymptomsPinAction } from './PatientSymptomsPinAction';
import { PatientSymptomsDocumentModal } from './PatientSymptomsDocumentModal';

export interface PatientSymptomsViewProps {
  readonly symptomsAssessments: readonly PatientAssessmentLedgerEntry[];
  readonly patientId: string;
  readonly patientName: string;
  readonly pinnedAssessmentId?: string | null;
  readonly locale?: AdminUiLocale;
  readonly onPin?: (assessmentId: string, version: number) => Promise<void>;
  readonly onUnpin?: () => Promise<void>;
}

function getSeverityBadgeClass(severity: number | string | null | undefined): string {
  const num = typeof severity === 'number' ? severity : parseFloat(String(severity || '0'));
  if (isNaN(num) || num <= 0) return 'bg-slate-100 text-slate-700 border-slate-200';
  if (num <= 3) return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (num <= 6) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-800 border-rose-200 font-extrabold';
}

export function PatientSymptomsView({
  symptomsAssessments,
  patientId,
  patientName,
  pinnedAssessmentId,
  locale = 'ar',
  onPin,
  onUnpin,
}: PatientSymptomsViewProps): React.ReactElement {
  const copy = getSymptomsCopy(locale);
  const { table: tableCopy } = copy;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedAssessmentForDoc, setSelectedAssessmentForDoc] =
    useState<PatientAssessmentLedgerEntry | null>(null);

  const filteredAssessments = useMemo(() => {
    return symptomsAssessments.filter((entry) => {
      if (statusFilter !== 'all' && entry.status !== statusFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const searchTarget = [
          entry.externalSubmissionId,
          entry.patientNameSubmitted,
          entry.staffNotes,
          entry.submittedAt,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!searchTarget.includes(q)) return false;
      }

      return true;
    });
  }, [symptomsAssessments, statusFilter, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-rose-600" />
            <span>{tableCopy.title}</span>
          </CardTitle>
          <Badge variant="outline" className="text-xs font-mono self-start sm:self-auto bg-slate-50">
            {symptomsAssessments.length}
          </Badge>
        </CardHeader>
        <CardContent className="pt-3">
          <p className="text-xs text-slate-500">{tableCopy.description}</p>
        </CardContent>
      </Card>

      {/* Filter Toolbar */}
      <div className="p-3 bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={locale === 'ar' ? 'بحث في الأعراض والشكاوى...' : 'Search symptoms...'}
            className="ps-9 text-xs h-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#1C3B2B]"
          >
            <option value="all">{locale === 'ar' ? 'جميع الحالات' : 'All Statuses'}</option>
            <option value="Submitted">{locale === 'ar' ? 'مقدم (جديد)' : 'Submitted'}</option>
            <option value="In_Review">{locale === 'ar' ? 'قيد المراجعة' : 'In Review'}</option>
            <option value="Approved">{locale === 'ar' ? 'معتمد' : 'Approved'}</option>
            <option value="Archived">{locale === 'ar' ? 'مؤرشف' : 'Archived'}</option>
          </select>

          {(searchQuery || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
              className="text-xs text-slate-500 hover:text-slate-800 px-2 py-1 transition"
            >
              {locale === 'ar' ? 'إعادة ضبط' : 'Reset'}
            </button>
          )}
        </div>
      </div>

      {/* Symptoms Table */}
      <Card className="border-slate-200/90 shadow-2xs overflow-hidden">
        <CardContent className="p-0">
          {filteredAssessments.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <Activity className="w-8 h-8 text-slate-300 mx-auto" />
              <h4 className="text-sm font-semibold text-slate-700">{tableCopy.emptyTitle}</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">{tableCopy.emptyDescription}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent bg-slate-50/80 border-b border-slate-200/80">
                    <TableHead className="text-xs font-bold text-slate-700 py-3">{tableCopy.date}</TableHead>
                    <TableHead className="text-xs font-bold text-slate-700 py-3">{tableCopy.complaintsSummary}</TableHead>
                    <TableHead className="text-xs font-bold text-slate-700 py-3">{tableCopy.status}</TableHead>
                    <TableHead className="text-xs font-bold text-slate-700 py-3 text-end">{tableCopy.actions}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAssessments.map((entry) => {
                    const isPinned = pinnedAssessmentId === entry.id;
                    const statusBadgeStyle =
                      PATIENT_PROFILE_CONFIG.assessmentStatusStyles[entry.status] ||
                      'bg-slate-100 text-slate-700 border-slate-200';

                    const rawChiefComplaints =
                      entry.sections?.chiefComplaints ||
                      (entry.sections as Record<string, unknown>)?.['chiefComplaints'];

                    let complaints: SymptomsComplaintSections['chiefComplaints']['items'] = [];
                    try {
                      if (rawChiefComplaints) {
                        const parsed =
                          SymptomsComplaintSectionsSchema.shape.chiefComplaints.parse(rawChiefComplaints);
                        complaints = parsed.items;
                      }
                    } catch {
                      // Graceful fallback
                    }

                    const dateDisplay = entry.submittedAt
                      ? String(entry.submittedAt).slice(0, 10)
                      : '—';

                    return (
                      <TableRow key={entry.id} className="hover:bg-slate-50/70 border-b border-slate-100 transition">
                        {/* Date */}
                        <TableCell className="text-xs font-medium text-slate-800 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {isPinned && (
                              <Badge className="bg-rose-100 text-rose-800 border-rose-300 gap-1 text-[10px] px-1.5 py-0 font-bold">
                                <Pin className="w-2.5 h-2.5 fill-current" />
                                <span>{tableCopy.pinnedBadge}</span>
                              </Badge>
                            )}
                            <span>{dateDisplay}</span>
                          </div>
                        </TableCell>

                        {/* Complaints Summary */}
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5 py-1">
                            {complaints.length === 0 ? (
                              <span className="text-xs text-slate-400 italic">
                                {locale === 'ar' ? 'استمارة مقدمة' : 'Submitted intake'}
                              </span>
                            ) : (
                              complaints.map((c) => {
                                const badgeClass = getSeverityBadgeClass(c.severity);
                                return (
                                  <span
                                    key={c.order}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-50 border border-slate-200 text-slate-800"
                                  >
                                    <span>{c.symptom}</span>
                                    {c.severity != null && (
                                      <span className={`px-1 rounded text-[10px] font-bold border ${badgeClass}`}>
                                        {c.severity}/10
                                      </span>
                                    )}
                                  </span>
                                );
                              })
                            )}
                          </div>
                        </TableCell>

                        {/* Status */}
                        <TableCell className="whitespace-nowrap">
                          <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${statusBadgeStyle}`}>
                            {entry.status}
                          </span>
                        </TableCell>

                        {/* Actions */}
                        <TableCell className="text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            {/* View Document Modal */}
                            <button
                              type="button"
                              onClick={() => setSelectedAssessmentForDoc(entry)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#1C3B2B] hover:bg-[#1C3B2B]/10 rounded-lg transition border border-slate-200 cursor-pointer"
                              title={tableCopy.viewDocument}
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{tableCopy.viewDocument}</span>
                            </button>

                            {/* Pin / Unpin Action */}
                            <PatientSymptomsPinAction
                              patientId={patientId}
                              assessmentId={entry.id}
                              version={entry.version}
                              status={entry.status}
                              isPinned={isPinned}
                              locale={locale}
                              onSuccess={() => {
                                if (isPinned) {
                                  onUnpin?.();
                                } else {
                                  onPin?.(entry.id, entry.version);
                                }
                              }}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Clinical Document Modal */}
      <PatientSymptomsDocumentModal
        assessment={selectedAssessmentForDoc}
        isOpen={Boolean(selectedAssessmentForDoc)}
        onClose={() => setSelectedAssessmentForDoc(null)}
        patientName={patientName}
        patientCode={patientId}
        locale={locale}
      />
    </div>
  );
}
