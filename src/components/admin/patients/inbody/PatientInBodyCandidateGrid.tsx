'use client';

import React from 'react';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { CandidateScan } from '@/modules/service-reports/domain/body-composition-device.types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export interface PatientInBodyCandidateGridProps {
  readonly candidates: readonly CandidateScan[];
  readonly selectedScanIds: ReadonlySet<string>;
  readonly onToggleSelect: (scanId: string) => void;
  readonly onSelectFilter: (filter: 'last_1' | 'last_5' | 'all') => void;
  readonly locale?: AdminUiLocale;
}

export function PatientInBodyCandidateGrid({
  candidates,
  selectedScanIds,
  onToggleSelect,
  onSelectFilter,
  locale = 'ar',
}: PatientInBodyCandidateGridProps): React.ReactElement {
  const copy = getDiagnosticsCopy(locale);
  const cCopy = copy.patientInBody.captureModal;
  const mCopy = copy.patientInBody.metrics;

  const availableCount = candidates.filter((c) => c.duplicateStatus === 'available').length;

  return (
    <div className="space-y-4">
      {/* Quick Select Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-stone-600">{cCopy.filterPresetsTitle}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onSelectFilter('last_1')}
            disabled={availableCount === 0}
            className="h-7 text-xs font-medium"
          >
            {cCopy.filterLastOne}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onSelectFilter('last_5')}
            disabled={availableCount === 0}
            className="h-7 text-xs font-medium"
          >
            {cCopy.filterLastFive}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onSelectFilter('all')}
            disabled={availableCount === 0}
            className="h-7 text-xs font-medium"
          >
            {cCopy.filterAllUnimported} ({availableCount})
          </Button>
        </div>
        <div className="text-xs text-stone-500">
          {selectedScanIds.size} / {availableCount} selected
        </div>
      </div>

      {/* Candidate Table */}
      <div className="max-h-72 overflow-y-auto rounded-md border border-stone-200 bg-white shadow-sm">
        <table className="w-full text-start text-xs">
          <thead className="sticky top-0 z-10 border-b border-stone-200 bg-stone-50 text-stone-600">
            <tr>
              <th className="w-10 px-3 py-2 text-center">
                <span className="sr-only">Select</span>
              </th>
              <th className="px-3 py-2 text-start font-semibold">Date & Time</th>
              <th className="px-3 py-2 text-start font-semibold">Device</th>
              <th className="px-3 py-2 text-start font-semibold">{mCopy.weightKg}</th>
              <th className="px-3 py-2 text-start font-semibold">{mCopy.smmKg}</th>
              <th className="px-3 py-2 text-start font-semibold">{mCopy.pbf}</th>
              <th className="px-3 py-2 text-start font-semibold">{mCopy.bmi}</th>
              <th className="px-3 py-2 text-start font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 text-stone-700">
            {candidates.map((scan) => {
              const isAvailable = scan.duplicateStatus === 'available';
              const isSelected = selectedScanIds.has(scan.externalScanId);

              return (
                <tr
                  key={scan.externalScanId}
                  className={`transition-colors ${
                    !isAvailable
                      ? 'bg-stone-50/70 opacity-60'
                      : isSelected
                      ? 'bg-emerald-50/50'
                      : 'hover:bg-stone-50'
                  }`}
                >
                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={!isAvailable}
                      onChange={() => onToggleSelect(scan.externalScanId)}
                      aria-label={`Select scan ${scan.externalScanId}`}
                      className="h-4 w-4 rounded border-stone-300 text-emerald-800 focus:ring-emerald-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    />
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-stone-900">
                    {scan.assessedAt}
                  </td>
                  <td className="px-3 py-2 font-medium text-stone-700">{scan.deviceModel}</td>
                  <td className="px-3 py-2 font-semibold text-stone-900">
                    {scan.metrics.weightKg} kg
                  </td>
                  <td className="px-3 py-2">
                    {scan.metrics.smmKg !== null && scan.metrics.smmKg !== undefined
                      ? `${scan.metrics.smmKg} kg`
                      : '—'}
                  </td>
                  <td className="px-3 py-2">
                    {scan.metrics.pbf !== null && scan.metrics.pbf !== undefined
                      ? `${scan.metrics.pbf} %`
                      : '—'}
                  </td>
                  <td className="px-3 py-2">
                    {scan.metrics.bmi !== null && scan.metrics.bmi !== undefined
                      ? scan.metrics.bmi
                      : '—'}
                  </td>
                  <td className="px-3 py-2">
                    {isAvailable ? (
                      <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-800">
                        {cCopy.statusAvailable}
                      </Badge>
                    ) : scan.duplicateStatus === 'already_imported_same_patient' ? (
                      <Badge variant="secondary" className="border-stone-300 bg-stone-200 text-stone-700">
                        {cCopy.statusAlreadyImportedSamePatient}
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="bg-rose-100 text-rose-800 border-rose-200">
                        {cCopy.statusAlreadyImportedOtherPatient}
                      </Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
