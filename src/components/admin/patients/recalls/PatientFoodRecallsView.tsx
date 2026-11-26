'use client';

import React, { useMemo, useState } from 'react';
import { FileText, Pin, Utensils } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { FOOD_RECALL_CONFIG } from '@/config/food-recall';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { getFoodRecallCopy } from '@/copy/food-recall.en';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import type { FoodRecallScope, UnifiedFoodRecallAnalysis } from '@/modules/assessments/domain/food-recall.types';
import {
  FoodRecallFiltersState,
  PatientFoodRecallFiltersToolbar,
} from './PatientFoodRecallFiltersToolbar';
import { PatientFoodRecallPinAction } from './PatientFoodRecallPinAction';
import { PatientFoodRecallDocumentModal } from './PatientFoodRecallDocumentModal';

export interface PatientFoodRecallsViewProps {
  readonly recalls: readonly PatientAssessmentLedgerEntry[];
  readonly patientId: string;
  readonly patientName: string;
  readonly pinnedAssessmentId?: string | null;
  readonly locale?: 'ar' | 'en';
  readonly onViewDocument?: (recall: PatientAssessmentLedgerEntry) => void;
  readonly onPin?: (assessmentId: string, version: number) => Promise<void>;
  readonly onUnpin?: () => Promise<void>;
}

export function PatientFoodRecallsView({
  recalls,
  patientId,
  patientName,
  pinnedAssessmentId,
  locale = 'ar',
  onViewDocument,
  onPin,
  onUnpin,
}: PatientFoodRecallsViewProps): React.ReactElement {
  const copy = getFoodRecallCopy(locale);
  const { table: tableCopy, scopesShort } = copy;

  const [filters, setFilters] = useState<FoodRecallFiltersState>({
    scope: 'all',
    status: 'all',
    searchQuery: '',
  });

  const [selectedRecallForDoc, setSelectedRecallForDoc] =
    useState<PatientAssessmentLedgerEntry | null>(null);

  const filteredRecalls = useMemo(() => {
    return recalls.filter((entry) => {
      // 1. Scope filter
      if (filters.scope !== 'all') {
        const entryScope = entry.recallScope || (entry.sections?.foodRecallAnalysis as UnifiedFoodRecallAnalysis)?.recallMeta?.recallScope;
        if (entryScope !== filters.scope) return false;
      }

      // 2. Status filter
      if (filters.status !== 'all' && entry.status !== filters.status) {
        return false;
      }

      // 3. Search query
      if (filters.searchQuery.trim()) {
        const q = filters.searchQuery.toLowerCase();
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
  }, [recalls, filters]);

  const handleResetFilters = () => {
    setFilters({
      scope: 'all',
      status: 'all',
      searchQuery: '',
    });
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Utensils className="w-5 h-5 text-[#1C3B2B]" />
            <span>{tableCopy.title}</span>
          </CardTitle>
          <Badge variant="outline" className="text-xs font-mono self-start sm:self-auto bg-slate-50">
            {recalls.length}
          </Badge>
        </CardHeader>
        <CardContent className="pt-3">
          <p className="text-xs text-slate-500">{tableCopy.description}</p>
        </CardContent>
      </Card>

      {/* Filter Toolbar */}
      <PatientFoodRecallFiltersToolbar
        filters={filters}
        onFiltersChange={setFilters}
        onReset={handleResetFilters}
        totalCount={recalls.length}
        filteredCount={filteredRecalls.length}
        locale={locale}
      />

      {/* Recalls Table */}
      <Card className="border-slate-200/90 shadow-2xs overflow-hidden">
        <CardContent className="p-0">
          {filteredRecalls.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <Utensils className="w-8 h-8 text-slate-300 mx-auto" />
              <h4 className="text-sm font-semibold text-slate-700">{tableCopy.emptyTitle}</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">{tableCopy.emptyDescription}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent bg-slate-50/80 border-b border-slate-200/80">
                    <TableHead className="text-xs font-bold text-slate-700 py-3">{tableCopy.dateRange}</TableHead>
                    <TableHead className="text-xs font-bold text-slate-700 py-3">{tableCopy.scope}</TableHead>
                    <TableHead className="text-xs font-bold text-slate-700 py-3">{tableCopy.status}</TableHead>
                    <TableHead className="text-xs font-bold text-slate-700 py-3">{tableCopy.avgCalories}</TableHead>
                    <TableHead className="text-xs font-bold text-slate-700 py-3">{tableCopy.macroSplit}</TableHead>
                    <TableHead className="text-xs font-bold text-slate-700 py-3 text-end">{tableCopy.actions}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecalls.map((entry) => {
                    const analysis = entry.sections?.foodRecallAnalysis as UnifiedFoodRecallAnalysis | undefined;
                    const scopeKey = (entry.recallScope || analysis?.recallMeta?.recallScope || '72-h') as FoodRecallScope;
                    const scopeBadgeStyle = FOOD_RECALL_CONFIG.scopeStyles[scopeKey] || FOOD_RECALL_CONFIG.scopeStyles['72-h'];
                    const statusBadgeStyle = PATIENT_PROFILE_CONFIG.assessmentStatusStyles[entry.status] || 'bg-slate-100 text-slate-700';
                    const isPinned = pinnedAssessmentId === entry.id;

                    const avgCalories = analysis?.overallAverages?.avgDailyCaloriesKcal ?? null;
                    const split = analysis?.overallAverages?.macroCalorieSplitPct;

                    const dateDisplay =
                      analysis?.recallMeta?.startDate && analysis?.recallMeta?.endDate
                        ? `${analysis.recallMeta.startDate} → ${analysis.recallMeta.endDate}`
                        : entry.submittedAt ? String(entry.submittedAt).slice(0, 10) : '—';

                    return (
                      <TableRow key={entry.id} className="hover:bg-slate-50/70 border-b border-slate-100 transition">
                        {/* Date Range */}
                        <TableCell className="text-xs font-medium text-slate-800 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {isPinned && (
                              <Badge className="bg-amber-100 text-amber-800 border-amber-300 gap-1 text-[10px] px-1.5 py-0 font-bold">
                                <Pin className="w-2.5 h-2.5 fill-current" />
                                <span>{tableCopy.pinnedBadge}</span>
                              </Badge>
                            )}
                            <span>{dateDisplay}</span>
                          </div>
                        </TableCell>

                        {/* Scope */}
                        <TableCell className="whitespace-nowrap">
                          <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${scopeBadgeStyle}`}>
                            {scopesShort[scopeKey] || scopeKey}
                          </span>
                        </TableCell>

                        {/* Status */}
                        <TableCell className="whitespace-nowrap">
                          <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${statusBadgeStyle}`}>
                            {entry.status}
                          </span>
                        </TableCell>

                        {/* Calories */}
                        <TableCell className="whitespace-nowrap text-xs text-slate-700 font-semibold font-mono">
                          {avgCalories != null ? `${Number(avgCalories).toLocaleString()} kcal` : '—'}
                        </TableCell>

                        {/* Macro Split */}
                        <TableCell className="whitespace-nowrap text-xs text-slate-600 font-mono">
                          {split ? (
                            <span className="flex items-center gap-1">
                              <span className="text-emerald-700 font-bold">{Math.round(split.proteinPct)}% P</span>
                              <span className="text-slate-300">/</span>
                              <span className="text-amber-700 font-bold">{Math.round(split.carbsPct)}% C</span>
                              <span className="text-slate-300">/</span>
                              <span className="text-indigo-700 font-bold">{Math.round(split.fatPct)}% F</span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </TableCell>

                        {/* Actions */}
                        <TableCell className="text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            {/* View Document Modal */}
                            <button
                              type="button"
                              onClick={() => {
                                if (onViewDocument) {
                                  onViewDocument(entry);
                                } else {
                                  setSelectedRecallForDoc(entry);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#1C3B2B] hover:bg-[#1C3B2B]/10 rounded-lg transition border border-slate-200 cursor-pointer"
                              title={tableCopy.viewDocument}
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{tableCopy.viewDocument}</span>
                            </button>

                            {/* Pin / Unpin Action */}
                            <PatientFoodRecallPinAction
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
      <PatientFoodRecallDocumentModal
        recall={selectedRecallForDoc}
        isOpen={Boolean(selectedRecallForDoc)}
        onClose={() => setSelectedRecallForDoc(null)}
        patientName={patientName}
        patientCode={patientId}
        locale={locale}
      />
    </div>
  );
}
