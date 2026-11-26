'use client';

import React from 'react';
import { Trash2, Scale, Dumbbell, Flame, Zap, GitCompare } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { BatchImportScanItem } from '@/actions/inbody-capture';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { BilingualFieldLabel } from './BilingualFieldLabel';

export interface PatientInBodyReviewSliderProps {
  readonly scans: readonly BatchImportScanItem[];
  readonly activeIndex: number;
  readonly onSelectIndex: (index: number) => void;
  readonly onUpdateScan: (index: number, updated: BatchImportScanItem) => void;
  readonly onRemoveScan: (index: number) => void;
  readonly locale?: AdminUiLocale;
}

export function PatientInBodyReviewSlider({
  scans,
  activeIndex,
  onSelectIndex,
  onUpdateScan,
  onRemoveScan,
  locale = 'ar',
}: PatientInBodyReviewSliderProps): React.ReactElement {
  const copy = getDiagnosticsCopy(locale);
  const cCopy = copy.patientInBody.captureModal;
  const bCopy = copy.patientInBody.bilingualMetrics;
  const gCopy = copy.patientInBody.groups;
  const badgeCopy = copy.patientInBody.badges;
  const symCopy = copy.patientInBody.symmetryOptions;
  const infoCopy = copy.patientInBody.metricInterpretations;

  if (scans.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
        {cCopy.noScansSelected}
      </div>
    );
  }

  const currentScan = scans[activeIndex] ?? scans[0];
  const safeIndex = scans[activeIndex] ? activeIndex : 0;

  // Auto-calculated helpers for live display
  const weight = currentScan.metrics.weightKg ?? 0;
  const smm = currentScan.metrics.smmKg ?? null;
  const pbf = currentScan.metrics.pbf ?? null;

  // Auto-derive smmPercent if not explicitly present in extendedMetrics
  const existingSmmPct = currentScan.extendedMetrics?.smmPercent as number | undefined;
  const computedSmmPct =
    existingSmmPct !== undefined
      ? existingSmmPct
      : weight > 0 && smm !== null
        ? Math.round((smm / weight) * 1000) / 10
        : null;

  // Auto-derive bfmKg if missing
  const bfmKg = currentScan.metrics.bfmKg ?? (weight > 0 && pbf !== null ? Math.round(weight * (pbf / 100) * 10) / 10 : null);
  const isBfmComputed = currentScan.metrics.bfmKg === null && bfmKg !== null;

  function updateMetricField(field: keyof BatchImportScanItem['metrics'], val: string): void {
    const num = val.trim() === '' ? null : parseFloat(val);
    const updatedMetrics = {
      ...currentScan.metrics,
      [field]: num,
    };

    // Auto-update smmPercent if weight or smm changed
    const updatedExtended = { ...(currentScan.extendedMetrics || {}) };
    const newWeight = field === 'weightKg' ? num : currentScan.metrics.weightKg;
    const newSmm = field === 'smmKg' ? num : currentScan.metrics.smmKg;
    if (newWeight && newWeight > 0 && newSmm && newSmm > 0) {
      updatedExtended.smmPercent = Math.round((newSmm / newWeight) * 1000) / 10;
    }

    onUpdateScan(safeIndex, {
      ...currentScan,
      metrics: updatedMetrics,
      extendedMetrics: Object.keys(updatedExtended).length > 0 ? updatedExtended : null,
    });
  }

  function updateExtendedField(field: string, val: string): void {
    const num = val.trim() === '' ? null : parseFloat(val);
    const updatedExtended = {
      ...(currentScan.extendedMetrics || {}),
      [field]: num,
    };
    onUpdateScan(safeIndex, {
      ...currentScan,
      extendedMetrics: updatedExtended,
    });
  }

  function updateNotes(notes: string): void {
    onUpdateScan(safeIndex, {
      ...currentScan,
      notes: notes.trim() === '' ? null : notes,
    });
  }

  const upperLowerValue = (currentScan.extendedMetrics?.upperLower as number) ?? 0;
  const upperValue = (currentScan.extendedMetrics?.upper as number) ?? 0;
  const lowerValue = (currentScan.extendedMetrics?.lower as number) ?? 0;

  return (
    <div className="space-y-4">
      {/* Scan Tabs Slider */}
      <div className="flex gap-2 overflow-x-auto pb-2 border-b border-stone-200">
        {scans.map((scan, idx) => {
          const isSelected = idx === safeIndex;
          return (
            <button
              key={scan.externalScanId}
              type="button"
              onClick={() => onSelectIndex(idx)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#1C3B2B] text-white shadow'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <span>{cCopy.scanTabLabel(idx, scan.assessedAt.slice(0, 16))}</span>
              <Badge
                variant="outline"
                className={`text-[10px] uppercase ${
                  isSelected ? 'border-emerald-300 text-emerald-200' : 'border-stone-300 text-stone-600'
                }`}
              >
                {scan.deviceModel}
              </Badge>
            </button>
          );
        })}
      </div>

      {/* Active Scan Review Card */}
      <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-4 space-y-4">
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
          <div>
            <h4 className="text-sm font-bold text-stone-900">
              {cCopy.scanTabLabel(safeIndex, currentScan.assessedAt)}
            </h4>
            <p className="text-xs text-stone-500 font-mono">
              Scan ID: {currentScan.externalScanId}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onRemoveScan(safeIndex)}
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 h-8 gap-1.5 text-xs cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{cCopy.deleteCandidateButton}</span>
          </Button>
        </div>

        {/* 1. Basic Measurements Group (3 in one row) */}
        <div className="rounded-xl border border-sky-200/90 bg-sky-50/20 p-3.5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-sky-100 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-6 h-6 rounded-md bg-sky-100 text-sky-800 shrink-0">
                <Scale className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-bold text-sky-950">{gCopy.measurements}</span>
            </div>
            <span className="text-[10px] text-sky-600/80 font-medium">{gCopy.measurementsSub}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <BilingualFieldLabel
                primary={bCopy.weightKg.primary}
                secondary={bCopy.weightKg.secondary}
                info={infoCopy.weightKg}
                required
              />
              <Input
                type="number"
                step="0.1"
                value={currentScan.metrics.weightKg ?? ''}
                onChange={(e) => updateMetricField('weightKg', e.target.value)}
                className="h-8 text-xs bg-white font-medium border-sky-300 focus:border-sky-500 focus:ring-sky-500/20 hover:border-sky-400"
                required
              />
            </div>
            <div>
              <BilingualFieldLabel
                primary={bCopy.heightCm.primary}
                secondary={bCopy.heightCm.secondary}
                badge={currentScan.metrics.heightCm ? badgeCopy.derived : undefined}
                info={infoCopy.heightCm}
              />
              <Input
                type="number"
                step="0.5"
                value={currentScan.metrics.heightCm ?? ''}
                onChange={(e) => updateMetricField('heightCm', e.target.value)}
                className="h-8 text-xs bg-white font-medium border-sky-300 focus:border-sky-500 focus:ring-sky-500/20 hover:border-sky-400"
              />
            </div>
            <div>
              <BilingualFieldLabel
                primary={bCopy.bmi.primary}
                secondary={bCopy.bmi.secondary}
                info={infoCopy.bmi}
              />
              <Input
                type="number"
                step="0.1"
                value={currentScan.metrics.bmi ?? ''}
                onChange={(e) => updateMetricField('bmi', e.target.value)}
                className="h-8 text-xs bg-white font-medium border-sky-300 focus:border-sky-500 focus:ring-sky-500/20 hover:border-sky-400"
              />
            </div>
          </div>
        </div>

        {/* 2. Muscles Data Group */}
        <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/25 p-3.5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-emerald-100 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 shrink-0">
                <Dumbbell className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-bold text-emerald-950">{gCopy.musclesData}</span>
            </div>
            <span className="text-[10px] text-emerald-600/80 font-medium">{gCopy.musclesDataSub}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <BilingualFieldLabel
                primary={bCopy.smmKg.primary}
                secondary={bCopy.smmKg.secondary}
                info={infoCopy.smmKg}
              />
              <Input
                type="number"
                step="0.1"
                value={currentScan.metrics.smmKg ?? ''}
                onChange={(e) => updateMetricField('smmKg', e.target.value)}
                className="h-8 text-xs bg-white border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400"
              />
            </div>
            <div>
              <BilingualFieldLabel
                primary={bCopy.smmPercent.primary}
                secondary={bCopy.smmPercent.secondary}
                badge={badgeCopy.computed}
                info={infoCopy.smmPercent}
              />
              <Input
                type="number"
                step="0.1"
                value={computedSmmPct ?? ''}
                onChange={(e) => updateExtendedField('smmPercent', e.target.value)}
                className="h-8 text-xs bg-emerald-50/50 border-emerald-300 font-semibold text-emerald-900 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400"
              />
            </div>
            <div>
              <BilingualFieldLabel
                primary={bCopy.softLeanMassKg.primary}
                secondary={bCopy.softLeanMassKg.secondary}
                info={infoCopy.softLeanMassKg}
              />
              <Input
                type="number"
                step="0.1"
                value={(currentScan.extendedMetrics?.softLeanMassKg as number) ?? ''}
                onChange={(e) => updateExtendedField('softLeanMassKg', e.target.value)}
                className="h-8 text-xs bg-white border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400"
              />
            </div>
            <div>
              <BilingualFieldLabel
                primary={bCopy.legMuscleLevel.primary}
                secondary={bCopy.legMuscleLevel.secondary}
                info={infoCopy.legMuscleLevel}
              />
              <Input
                type="number"
                step="0.5"
                value={(currentScan.extendedMetrics?.legMuscleLevel as number) ?? ''}
                onChange={(e) => updateExtendedField('legMuscleLevel', e.target.value)}
                className="h-8 text-xs bg-white border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400"
              />
            </div>
          </div>
        </div>

        {/* 3. Fats Data Group (reordered: bfmKg before pbf) */}
        <div className="rounded-xl border border-amber-200/90 bg-amber-50/25 p-3.5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-amber-100 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-6 h-6 rounded-md bg-amber-100 text-amber-800 shrink-0">
                <Flame className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-bold text-amber-950">{gCopy.fatsData}</span>
            </div>
            <span className="text-[10px] text-amber-700/80 font-medium">{gCopy.fatsDataSub}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <BilingualFieldLabel
                primary={bCopy.bfmKg.primary}
                secondary={bCopy.bfmKg.secondary}
                badge={isBfmComputed ? badgeCopy.computed : undefined}
                info={infoCopy.bfmKg}
              />
              <Input
                type="number"
                step="0.1"
                value={bfmKg ?? ''}
                onChange={(e) => updateMetricField('bfmKg', e.target.value)}
                className="h-8 text-xs bg-white border-amber-300 focus:border-amber-500 focus:ring-amber-500/20 hover:border-amber-400"
              />
            </div>
            <div>
              <BilingualFieldLabel
                primary={bCopy.pbf.primary}
                secondary={bCopy.pbf.secondary}
                info={infoCopy.pbf}
              />
              <Input
                type="number"
                step="0.1"
                value={currentScan.metrics.pbf ?? ''}
                onChange={(e) => updateMetricField('pbf', e.target.value)}
                className="h-8 text-xs bg-white border-amber-300 focus:border-amber-500 focus:ring-amber-500/20 hover:border-amber-400"
              />
            </div>
            <div>
              <BilingualFieldLabel
                primary={bCopy.visceralFatLevel.primary}
                secondary={bCopy.visceralFatLevel.secondary}
                info={infoCopy.visceralFatLevel}
              />
              <Input
                type="number"
                step="1"
                value={currentScan.metrics.visceralFatLevel ?? ''}
                onChange={(e) => updateMetricField('visceralFatLevel', e.target.value)}
                className="h-8 text-xs bg-white border-amber-300 focus:border-amber-500 focus:ring-amber-500/20 hover:border-amber-400"
              />
            </div>
          </div>
        </div>

        {/* 4. Metabolism & Overall Score Group */}
        <div className="rounded-xl border border-purple-200/90 bg-purple-50/25 p-3.5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-purple-100 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-6 h-6 rounded-md bg-purple-100 text-purple-800 shrink-0">
                <Zap className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-bold text-purple-950">{gCopy.metabolismAndScore}</span>
            </div>
            <span className="text-[10px] text-purple-700/80 font-medium">{gCopy.metabolismAndScoreSub}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <BilingualFieldLabel
                primary={bCopy.bmrKcal.primary}
                secondary={bCopy.bmrKcal.secondary}
                info={infoCopy.bmrKcal}
              />
              <Input
                type="number"
                step="1"
                value={currentScan.metrics.bmrKcal ?? ''}
                onChange={(e) => updateMetricField('bmrKcal', e.target.value)}
                className="h-8 text-xs bg-white border-purple-300 focus:border-purple-500 focus:ring-purple-500/20 hover:border-purple-400"
              />
            </div>
            <div>
              <BilingualFieldLabel
                primary={bCopy.inbodyScore.primary}
                secondary={bCopy.inbodyScore.secondary}
                info={infoCopy.inbodyScore}
              />
              <Input
                type="number"
                step="1"
                value={currentScan.metrics.inbodyScore ?? ''}
                onChange={(e) => updateMetricField('inbodyScore', e.target.value)}
                className="h-8 text-xs bg-white font-bold text-purple-950 border-purple-300 focus:border-purple-500 focus:ring-purple-500/20 hover:border-purple-400"
              />
            </div>
          </div>
        </div>

        {/* 5. Symmetry Analysis Group (Segmental BIA) */}
        <div className="rounded-xl border border-teal-200/90 bg-teal-50/30 p-3.5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-teal-100 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-6 h-6 rounded-md bg-teal-100 text-teal-800 shrink-0">
                <GitCompare className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-bold text-teal-950">{gCopy.symmetryAnalysis}</span>
              <span className="inline-flex items-center rounded-full bg-teal-100 px-2 py-0.5 text-[9px] font-semibold text-teal-800 border border-teal-200">
                Segmental Analysis
              </span>
            </div>
            <span className="text-[10px] text-teal-700/80 font-medium">{gCopy.symmetryAnalysisSub}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {/* Upper-Lower Balance */}
            <div className="bg-white rounded-md p-2.5 border border-stone-200">
              <BilingualFieldLabel
                primary={bCopy.upperLower.primary}
                secondary={bCopy.upperLower.secondary}
                info={infoCopy.upperLower}
              />
              <select
                value={upperLowerValue}
                onChange={(e) => updateExtendedField('upperLower', e.target.value)}
                className="w-full h-8 text-xs rounded-md border border-teal-300 bg-white px-2 font-medium text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 hover:border-teal-400 cursor-pointer"
              >
                <option value={0}>{symCopy.upperLower.balanced}</option>
                <option value={1}>{symCopy.upperLower.upperDeveloped}</option>
                <option value={2}>{symCopy.upperLower.lowerDeveloped}</option>
                <option value={3}>{symCopy.upperLower.imbalanced}</option>
              </select>
            </div>

            {/* Upper Body Symmetry */}
            <div className="bg-white rounded-md p-2.5 border border-stone-200">
              <BilingualFieldLabel
                primary={bCopy.upper.primary}
                secondary={bCopy.upper.secondary}
                info={infoCopy.upper}
              />
              <select
                value={upperValue}
                onChange={(e) => updateExtendedField('upper', e.target.value)}
                className="w-full h-8 text-xs rounded-md border border-teal-300 bg-white px-2 font-medium text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 hover:border-teal-400 cursor-pointer"
              >
                <option value={0}>{symCopy.segmental.balanced}</option>
                <option value={1}>{symCopy.segmental.imbalanced}</option>
              </select>
            </div>

            {/* Lower Body Symmetry */}
            <div className="bg-white rounded-md p-2.5 border border-stone-200">
              <BilingualFieldLabel
                primary={bCopy.lower.primary}
                secondary={bCopy.lower.secondary}
                info={infoCopy.lower}
              />
              <select
                value={lowerValue}
                onChange={(e) => updateExtendedField('lower', e.target.value)}
                className="w-full h-8 text-xs rounded-md border border-teal-300 bg-white px-2 font-medium text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 hover:border-teal-400 cursor-pointer"
              >
                <option value={0}>{symCopy.segmental.balanced}</option>
                <option value={1}>{symCopy.segmental.imbalanced}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Clinical Notes */}
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            <span>ملاحظات سريرية</span>
            <span className="block text-[10px] text-stone-400 font-normal">Clinical Notes & Findings</span>
          </label>
          <Input
            type="text"
            placeholder="ملاحظات سريرية اختيارية لهذا الفحص..."
            value={currentScan.notes ?? ''}
            onChange={(e) => updateNotes(e.target.value)}
            className="h-8 text-xs bg-white border-stone-300 focus:border-emerald-600 focus:ring-emerald-500/20 hover:border-stone-400"
          />
        </div>
      </div>
    </div>
  );
}
