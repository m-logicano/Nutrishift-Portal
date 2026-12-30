'use client';

import React, { useState, useTransition } from 'react';
import {
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  ArrowRight,
  Scale,
  Dumbbell,
  Flame,
  Zap,
  GitCompare,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import {
  type BatchImportScanItem,
  batchImportPatientInBodyAction,
} from '@/actions/inbody-capture';
import type { CandidateScan } from '@/modules/service-reports/domain/body-composition-device.types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PatientInBodyCandidateGrid } from './PatientInBodyCandidateGrid';
import { PatientInBodyReviewSlider } from './PatientInBodyReviewSlider';
import { BilingualFieldLabel } from './BilingualFieldLabel';
import {
  applyMassInput,
  applyPercentInput,
  getComputedPairFlags,
  recomputePairForWeight,
  type MassPercentPairState,
} from './inbody-interconnected-metrics';

export interface PatientInBodyCaptureModalProps {
  readonly patientId: string;
  readonly appointmentId?: string | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onBack?: () => void;
  readonly backLabel?: string;
  readonly onSuccess?: () => void;
  readonly patientHeightCm?: number | null;
  readonly locale?: AdminUiLocale;
}

type ModalTab = 'csv' | 'manual';
type CsvStep = 'upload' | 'select' | 'review';
type ManualDeviceModel = 'H40' | 'H30' | 'OMRON_BF511';

export function PatientInBodyCaptureModal({
  patientId,
  appointmentId = null,
  isOpen,
  onClose,
  onBack,
  backLabel,
  onSuccess,
  patientHeightCm = null,
  locale = 'ar',
}: PatientInBodyCaptureModalProps): React.ReactElement {
  const [activeTab, setActiveTab] = useState<ModalTab>('csv');
  const [csvStep, setCsvStep] = useState<CsvStep>('upload');
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // CSV Ingestion State
  const [detectedModel, setDetectedModel] = useState<string>('H40');
  const [candidates, setCandidates] = useState<CandidateScan[]>([]);
  const [selectedScanIds, setSelectedScanIds] = useState<Set<string>>(new Set());
  const [reviewScans, setReviewScans] = useState<BatchImportScanItem[]>([]);
  const [activeReviewIndex, setActiveReviewIndex] = useState(0);

  // Manual Entry State
  const [manualModel, setManualModel] = useState<ManualDeviceModel>('H40');
  const [manualAssessedAt, setManualAssessedAt] = useState<string>(
    new Date().toISOString().slice(0, 16)
  );
  const [manualWeightKg, setManualWeightKg] = useState<string>('');
  const [manualHeightCm, setManualHeightCm] = useState<string>(
    patientHeightCm ? String(patientHeightCm) : ''
  );
  const [musclePair, setMusclePair] = useState<MassPercentPairState>({
    mass: '',
    percent: '',
    source: null,
  });
  const [fatPair, setFatPair] = useState<MassPercentPairState>({
    mass: '',
    percent: '',
    source: null,
  });
  const [manualBmi, setManualBmi] = useState<string>('');
  const [manualVisceralFat, setManualVisceralFat] = useState<string>('');
  const [manualBmrKcal, setManualBmrKcal] = useState<string>('');
  const [manualInBodyScore, setManualInBodyScore] = useState<string>('');
  const [manualSoftLeanMassKg, setManualSoftLeanMassKg] = useState<string>('');
  const [manualLegMuscleLevel, setManualLegMuscleLevel] = useState<string>('');
  const [manualNotes, setManualNotes] = useState<string>('');

  const [manualUpperLower, setManualUpperLower] = useState<number>(0);
  const [manualUpper, setManualUpper] = useState<number>(0);
  const [manualLower, setManualLower] = useState<number>(0);

  const copy = getDiagnosticsCopy(locale);
  const cCopy = copy.patientInBody.captureModal;
  const bCopy = copy.patientInBody.bilingualMetrics;
  const gCopy = copy.patientInBody.groups;
  const badgeCopy = copy.patientInBody.badges;
  const symCopy = copy.patientInBody.symmetryOptions;
  const infoCopy = copy.patientInBody.metricInterpretations;

  function resetState(): void {
    setCsvStep('upload');
    setCandidates([]);
    setSelectedScanIds(new Set());
    setReviewScans([]);
    setActiveReviewIndex(0);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  function handleClose(): void {
    resetState();
    onClose();
  }

  // --- CSV UPLOAD HANDLER ---
  async function handleFileUpload(file: File): Promise<void> {
    setIsUploading(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('patientId', patientId);

      const res = await fetch(`/api/admin/inbody/parse-csv?patientId=${encodeURIComponent(patientId)}`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to parse CSV file.');
      }

      setDetectedModel(data.deviceModel);
      setCandidates(data.scans);

      // Pre-select latest available scan by default
      const available = (data.scans as CandidateScan[]).filter((c) => c.duplicateStatus === 'available');
      if (available.length > 0) {
        setSelectedScanIds(new Set([available[0].externalScanId]));
      }

      setCsvStep('select');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error uploading and parsing CSV.');
    } finally {
      setIsUploading(false);
    }
  }

  // --- FILTER & SELECTION HANDLERS ---
  function handleSelectFilter(filter: 'last_1' | 'last_5' | 'all'): void {
    const available = candidates.filter((c) => c.duplicateStatus === 'available');
    if (filter === 'last_1') {
      const latest = available[0];
      setSelectedScanIds(latest ? new Set([latest.externalScanId]) : new Set());
    } else if (filter === 'last_5') {
      const first5 = available.slice(0, 5).map((c) => c.externalScanId);
      setSelectedScanIds(new Set(first5));
    } else if (filter === 'all') {
      const allIds = available.map((c) => c.externalScanId);
      setSelectedScanIds(new Set(allIds));
    }
  }

  function handleToggleSelect(scanId: string): void {
    setSelectedScanIds((prev) => {
      const next = new Set(prev);
      if (next.has(scanId)) {
        next.delete(scanId);
      } else {
        next.add(scanId);
      }
      return next;
    });
  }

  // --- PROCEED TO REVIEW ---
  function handleProceedToReview(): void {
    const selected = candidates.filter((c) => selectedScanIds.has(c.externalScanId));
    if (selected.length === 0) {
      setErrorMsg(cCopy.noScansSelected);
      return;
    }

    const items: BatchImportScanItem[] = selected.map((s) => ({
      externalScanId: s.externalScanId,
      assessedAt: s.assessedAt,
      deviceModel: s.deviceModel,
      metrics: {
        ...s.metrics,
        heightCm: s.metrics.heightCm ?? patientHeightCm ?? null,
      },
      extendedMetrics: s.extendedMetrics ?? null,
      notes: null,
    }));

    setReviewScans(items);
    setActiveReviewIndex(0);
    setErrorMsg(null);
    setCsvStep('review');
  }

  function handleUpdateReviewScan(index: number, updated: BatchImportScanItem): void {
    setReviewScans((prev) => {
      const next = [...prev];
      next[index] = updated;
      return next;
    });
  }

  function handleRemoveReviewScan(index: number): void {
    setReviewScans((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next;
    });
    if (activeReviewIndex >= reviewScans.length - 1 && activeReviewIndex > 0) {
      setActiveReviewIndex(activeReviewIndex - 1);
    }
  }

  // --- CONFIRM BATCH IMPORT ---
  function handleConfirmBatchImport(): void {
    if (reviewScans.length === 0) {
      setErrorMsg(cCopy.noScansSelected);
      return;
    }

    setErrorMsg(null);
    startTransition(async () => {
      const res = await batchImportPatientInBodyAction({
        patientId,
        appointmentId: appointmentId ?? undefined,
        scans: reviewScans,
      });

      if (!res.success) {
        setErrorMsg(res.error || 'Batch import failed.');
        return;
      }

      setSuccessMsg(cCopy.importSuccessMessage);
      setTimeout(() => {
        handleClose();
        onSuccess?.();
      }, 1200);
    });
  }

  // --- MANUAL ENTRY AUTO-CALCULATORS ---
  function handleWeightChange(val: string): void {
    setManualWeightKg(val);
    const w = parseFloat(val);
    const h = parseFloat(manualHeightCm);
    if (!Number.isNaN(w) && w > 0 && !Number.isNaN(h) && h > 0) {
      setManualBmi((w / Math.pow(h / 100, 2)).toFixed(1));
    }
    setMusclePair((prev) => recomputePairForWeight(prev, val));
    setFatPair((prev) => recomputePairForWeight(prev, val));
  }

  function handleHeightChange(val: string): void {
    setManualHeightCm(val);
    const w = parseFloat(manualWeightKg);
    const h = parseFloat(val);
    if (!Number.isNaN(w) && w > 0 && !Number.isNaN(h) && h > 0) {
      setManualBmi((w / Math.pow(h / 100, 2)).toFixed(1));
    }
  }

  function handleSmmChange(val: string): void {
    setMusclePair((prev) => applyMassInput(prev, val, manualWeightKg));
  }

  function handleSmmPercentChange(val: string): void {
    setMusclePair((prev) => applyPercentInput(prev, val, manualWeightKg));
  }

  function handleBfmChange(val: string): void {
    setFatPair((prev) => applyMassInput(prev, val, manualWeightKg));
  }

  function handlePbfChange(val: string): void {
    setFatPair((prev) => applyPercentInput(prev, val, manualWeightKg));
  }

  const muscleFlags = getComputedPairFlags(musclePair, manualWeightKg);
  const fatFlags = getComputedPairFlags(fatPair, manualWeightKg);

  // --- MANUAL ENTRY SUBMIT ---
  function handleManualSubmit(e: React.FormEvent): void {
    e.preventDefault();
    const weight = parseFloat(manualWeightKg);
    if (Number.isNaN(weight) || weight <= 0) {
      setErrorMsg('Please enter a valid positive weight.');
      return;
    }

    const extendedMetrics: Record<string, unknown> = {};
    if (musclePair.percent.trim()) {
      extendedMetrics.smmPercent = parseFloat(musclePair.percent);
    }
    if (manualModel === 'H40') {
      if (manualSoftLeanMassKg.trim()) {
        extendedMetrics.softLeanMassKg = parseFloat(manualSoftLeanMassKg);
      }
      if (manualLegMuscleLevel.trim()) {
        extendedMetrics.legMuscleLevel = parseFloat(manualLegMuscleLevel);
      }
      extendedMetrics.upperLower = manualUpperLower;
      extendedMetrics.upper = manualUpper;
      extendedMetrics.lower = manualLower;
    }

    const scanItem: BatchImportScanItem = {
      externalScanId: `${manualModel}-manual-${Date.now()}`,
      assessedAt: manualAssessedAt.includes('T')
        ? manualAssessedAt.replace('T', ' ') + ':00'
        : manualAssessedAt,
      deviceModel: manualModel,
      metrics: {
        weightKg: weight,
        heightCm: manualHeightCm ? parseFloat(manualHeightCm) : null,
        smmKg: musclePair.mass.trim() ? parseFloat(musclePair.mass) : null,
        bfmKg: fatPair.mass.trim() ? parseFloat(fatPair.mass) : null,
        pbf: fatPair.percent.trim() ? parseFloat(fatPair.percent) : null,
        bmi: manualBmi ? parseFloat(manualBmi) : null,
        visceralFatLevel: manualVisceralFat ? parseInt(manualVisceralFat, 10) : null,
        bmrKcal: manualBmrKcal ? parseInt(manualBmrKcal, 10) : null,
        inbodyScore:
          manualModel !== 'OMRON_BF511' && manualInBodyScore
            ? parseInt(manualInBodyScore, 10)
            : null,
      },
      extendedMetrics: Object.keys(extendedMetrics).length > 0 ? extendedMetrics : null,
      notes: manualNotes.trim() || null,
    };

    setErrorMsg(null);
    startTransition(async () => {
      const res = await batchImportPatientInBodyAction({
        patientId,
        appointmentId: appointmentId ?? undefined,
        scans: [scanItem],
      });

      if (!res.success) {
        setErrorMsg(res.error || 'Failed to save manual assessment.');
        return;
      }

      setSuccessMsg(cCopy.importSuccessMessage);
      setTimeout(() => {
        handleClose();
        onSuccess?.();
      }, 1200);
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-3xl sm:max-w-4xl max-h-[90vh] overflow-y-auto bg-white text-stone-900 border-stone-200 shadow-2xl p-6">
        <DialogHeader className="border-b border-stone-200 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-xl font-bold text-[#1C3B2B] flex items-center gap-2">
                <Scale className="w-5 h-5 text-[#C59B48]" />
                <span>{cCopy.modalTitle}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-stone-600 mt-1">
                {cCopy.modalSubtitle}
              </DialogDescription>
            </div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition-all cursor-pointer shadow-2xs"
                title={locale === 'en' ? 'Back to previous view' : 'رجوع إلى النافذة السابقة'}
              >
                {locale === 'en' ? (
                  <ArrowLeft className="w-4 h-4 text-emerald-800" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-emerald-800" />
                )}
                <span>{backLabel || (locale === 'en' ? 'Back' : 'رجوع')}</span>
              </button>
            )}
          </div>

          {/* Tab Selector */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('csv');
                setErrorMsg(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeTab === 'csv'
                  ? 'bg-[#1C3B2B] text-white shadow'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {cCopy.tabCsv}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('manual');
                setErrorMsg(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeTab === 'manual'
                  ? 'bg-[#1C3B2B] text-white shadow'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {cCopy.tabManual}
            </button>
          </div>
        </DialogHeader>

        {/* Error / Success Alerts */}
        {errorMsg && (
          <div className="rounded-md border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* TAB 1: CSV COLLECTIVE IMPORT */}
        {activeTab === 'csv' && (
          <div className="py-2 space-y-4">
            {/* Step 1: Upload */}
            {csvStep === 'upload' && (
              <div className="rounded-xl border-2 border-dashed border-stone-300 hover:border-emerald-700 bg-stone-50/50 p-8 text-center transition-colors">
                <input
                  type="file"
                  id="csv-file-input"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f);
                  }}
                  disabled={isUploading}
                />
                <label
                  htmlFor="csv-file-input"
                  className="cursor-pointer flex flex-col items-center justify-center space-y-3"
                >
                  <div className="rounded-full bg-emerald-100/70 p-3 text-emerald-900">
                    {isUploading ? (
                      <Loader2 className="h-8 w-8 animate-spin" />
                    ) : (
                      <UploadCloud className="h-8 w-8 text-[#1C3B2B]" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-stone-800">
                      {cCopy.csvDropzoneTitle}
                    </p>
                    <p className="text-xs text-stone-500 mt-1">
                      {cCopy.csvDropzoneDesc}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUploading}
                    className="pointer-events-none mt-2"
                  >
                    Select CSV File
                  </Button>
                </label>
              </div>
            )}

            {csvStep === 'upload' && onBack && (
              <div className="flex justify-start pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onBack}
                  className="text-xs font-semibold flex items-center gap-1.5 text-slate-700 border-slate-300 hover:bg-slate-100"
                >
                  {locale === 'en' ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                  <span>{backLabel || (locale === 'en' ? 'Back' : 'رجوع')}</span>
                </Button>
              </div>
            )}

            {/* Step 2: Select Candidates */}
            {csvStep === 'select' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-700">
                    Detected Model: <span className="text-emerald-800 font-bold">{detectedModel}</span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCsvStep('upload')}
                    className="h-7 text-xs text-stone-500 hover:text-stone-800"
                  >
                    Choose Different File
                  </Button>
                </div>

                <PatientInBodyCandidateGrid
                  candidates={candidates}
                  selectedScanIds={selectedScanIds}
                  onToggleSelect={handleToggleSelect}
                  onSelectFilter={handleSelectFilter}
                  locale={locale}
                />

                <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCsvStep('upload')}
                    className="text-xs"
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    onClick={handleProceedToReview}
                    disabled={selectedScanIds.size === 0}
                    className="bg-[#1C3B2B] hover:bg-[#163023] text-white text-xs gap-1.5"
                  >
                    <span>Proceed to Review ({selectedScanIds.size})</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Review Slider */}
            {csvStep === 'review' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-stone-900">{cCopy.reviewSliderTitle}</h3>
                    <p className="text-xs text-stone-500">{cCopy.reviewSliderDesc}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCsvStep('select')}
                    className="text-xs text-stone-600 gap-1"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Selection</span>
                  </Button>
                </div>

                <PatientInBodyReviewSlider
                  scans={reviewScans}
                  activeIndex={activeReviewIndex}
                  onSelectIndex={setActiveReviewIndex}
                  onUpdateScan={handleUpdateReviewScan}
                  onRemoveScan={handleRemoveReviewScan}
                  locale={locale}
                />

                <div className="flex justify-between items-center pt-3 border-t border-stone-200">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCsvStep('select')}
                    className="text-xs"
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    onClick={handleConfirmBatchImport}
                    disabled={reviewScans.length === 0 || isPending}
                    className="bg-[#1C3B2B] hover:bg-[#163023] text-white text-xs font-semibold gap-2"
                  >
                    {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{cCopy.confirmBatchImportButton(reviewScans.length)}</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MANUAL ENTRY */}
        {activeTab === 'manual' && (
          <form onSubmit={handleManualSubmit} className="py-2 space-y-4">
            <div className="space-y-2 border-b border-stone-200 pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-semibold text-stone-700">{cCopy.deviceSelectorLabel}:</label>
                <div className="flex flex-wrap gap-2">
                  {(['H40', 'H30', 'OMRON_BF511'] as const).map((model) => (
                    <button
                      key={model}
                      type="button"
                      onClick={() => setManualModel(model)}
                      className={`px-3 py-1 text-xs rounded font-medium border cursor-pointer transition-colors ${
                        manualModel === model
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-900 font-bold'
                          : 'border-stone-300 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      {cCopy.devices[model]}
                    </button>
                  ))}
                </div>
              </div>
              {manualModel === 'OMRON_BF511' && (
                <p className="text-[11px] text-emerald-800 bg-emerald-50/70 border border-emerald-200 rounded-md px-2.5 py-1.5">
                  {cCopy.omronReadoutHint}
                </p>
              )}
            </div>

            {/* Date & Time Header Row */}
            <div className="rounded-lg border border-stone-200 bg-white p-3">
              <div className="max-w-xs">
                <BilingualFieldLabel
                  primary="تاريخ ووقت الفحص"
                  secondary="Assessment Date & Time"
                  required
                />
                <Input
                  type="datetime-local"
                  value={manualAssessedAt}
                  onChange={(e) => setManualAssessedAt(e.target.value)}
                  className="h-8 text-xs bg-white border-stone-300 focus:border-emerald-600 focus:ring-emerald-500/20 hover:border-stone-400"
                  required
                />
              </div>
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
                    value={manualWeightKg}
                    onChange={(e) => handleWeightChange(e.target.value)}
                    className="h-8 text-xs bg-white font-medium border-sky-300 focus:border-sky-500 focus:ring-sky-500/20 hover:border-sky-400"
                    required
                  />
                </div>
                <div>
                  <BilingualFieldLabel
                    primary={bCopy.heightCm.primary}
                    secondary={bCopy.heightCm.secondary}
                    info={infoCopy.heightCm}
                  />
                  <Input
                    type="number"
                    step="0.5"
                    value={manualHeightCm}
                    onChange={(e) => handleHeightChange(e.target.value)}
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
                    value={manualBmi}
                    onChange={(e) => setManualBmi(e.target.value)}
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
              <div
                className={`grid gap-3 text-xs ${
                  manualModel === 'OMRON_BF511'
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-2 sm:grid-cols-4'
                }`}
              >
                {manualModel === 'OMRON_BF511' ? (
                  <>
                    <div>
                      <BilingualFieldLabel
                        primary={bCopy.smmPercent.primary}
                        secondary={bCopy.smmPercent.secondary}
                        badge={muscleFlags.isPercentComputed ? badgeCopy.computed : badgeCopy.measured}
                        info={infoCopy.smmPercent}
                      />
                      <Input
                        type="number"
                        step="0.1"
                        value={musclePair.percent}
                        onChange={(e) => handleSmmPercentChange(e.target.value)}
                        className={`h-8 text-xs border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400 ${
                          muscleFlags.isPercentComputed
                            ? 'bg-emerald-50/50 font-semibold text-emerald-900'
                            : 'bg-white'
                        }`}
                      />
                    </div>
                    <div>
                      <BilingualFieldLabel
                        primary={bCopy.smmKg.primary}
                        secondary={bCopy.smmKg.secondary}
                        badge={muscleFlags.isMassComputed ? badgeCopy.computed : undefined}
                        info={infoCopy.smmKg}
                      />
                      <Input
                        type="number"
                        step="0.1"
                        value={musclePair.mass}
                        onChange={(e) => handleSmmChange(e.target.value)}
                        className={`h-8 text-xs border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400 ${
                          muscleFlags.isMassComputed
                            ? 'bg-emerald-50/50 font-semibold text-emerald-900'
                            : 'bg-white'
                        }`}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <BilingualFieldLabel
                        primary={bCopy.smmKg.primary}
                        secondary={bCopy.smmKg.secondary}
                        badge={muscleFlags.isMassComputed ? badgeCopy.computed : undefined}
                        info={infoCopy.smmKg}
                      />
                      <Input
                        type="number"
                        step="0.1"
                        value={musclePair.mass}
                        onChange={(e) => handleSmmChange(e.target.value)}
                        className={`h-8 text-xs border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400 ${
                          muscleFlags.isMassComputed
                            ? 'bg-emerald-50/50 font-semibold text-emerald-900'
                            : 'bg-white'
                        }`}
                      />
                    </div>
                    <div>
                      <BilingualFieldLabel
                        primary={bCopy.smmPercent.primary}
                        secondary={bCopy.smmPercent.secondary}
                        badge={muscleFlags.isPercentComputed ? badgeCopy.computed : undefined}
                        info={infoCopy.smmPercent}
                      />
                      <Input
                        type="number"
                        step="0.1"
                        value={musclePair.percent}
                        onChange={(e) => handleSmmPercentChange(e.target.value)}
                        className={`h-8 text-xs border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400 ${
                          muscleFlags.isPercentComputed
                            ? 'bg-emerald-50/50 font-semibold text-emerald-900'
                            : 'bg-white'
                        }`}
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
                        value={manualSoftLeanMassKg}
                        onChange={(e) => setManualSoftLeanMassKg(e.target.value)}
                        className="h-8 text-xs bg-white border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400"
                        disabled={manualModel !== 'H40'}
                        placeholder={manualModel !== 'H40' ? 'H40 only' : ''}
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
                        value={manualLegMuscleLevel}
                        onChange={(e) => setManualLegMuscleLevel(e.target.value)}
                        className="h-8 text-xs bg-white border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20 hover:border-emerald-400"
                        disabled={manualModel !== 'H40'}
                        placeholder={manualModel !== 'H40' ? 'H40 only' : ''}
                      />
                    </div>
                  </>
                )}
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
                    badge={fatFlags.isMassComputed ? badgeCopy.computed : undefined}
                    info={infoCopy.bfmKg}
                  />
                  <Input
                    type="number"
                    step="0.1"
                    value={fatPair.mass}
                    onChange={(e) => handleBfmChange(e.target.value)}
                    className={`h-8 text-xs border-amber-300 focus:border-amber-500 focus:ring-amber-500/20 hover:border-amber-400 ${
                      fatFlags.isMassComputed
                        ? 'bg-amber-50/50 font-semibold text-amber-900'
                        : 'bg-white'
                    }`}
                  />
                </div>
                <div>
                  <BilingualFieldLabel
                    primary={bCopy.pbf.primary}
                    secondary={bCopy.pbf.secondary}
                    badge={fatFlags.isPercentComputed ? badgeCopy.computed : undefined}
                    info={infoCopy.pbf}
                  />
                  <Input
                    type="number"
                    step="0.1"
                    value={fatPair.percent}
                    onChange={(e) => handlePbfChange(e.target.value)}
                    className={`h-8 text-xs border-amber-300 focus:border-amber-500 focus:ring-amber-500/20 hover:border-amber-400 ${
                      fatFlags.isPercentComputed
                        ? 'bg-amber-50/50 font-semibold text-amber-900'
                        : 'bg-white'
                    }`}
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
                    value={manualVisceralFat}
                    onChange={(e) => setManualVisceralFat(e.target.value)}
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
              <div
                className={`grid gap-3 text-xs ${
                  manualModel === 'OMRON_BF511' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                <div>
                  <BilingualFieldLabel
                    primary={bCopy.bmrKcal.primary}
                    secondary={bCopy.bmrKcal.secondary}
                    info={infoCopy.bmrKcal}
                  />
                  <Input
                    type="number"
                    step="1"
                    value={manualBmrKcal}
                    onChange={(e) => setManualBmrKcal(e.target.value)}
                    className="h-8 text-xs bg-white border-purple-300 focus:border-purple-500 focus:ring-purple-500/20 hover:border-purple-400"
                  />
                </div>
                {manualModel !== 'OMRON_BF511' && (
                  <div>
                    <BilingualFieldLabel
                      primary={bCopy.inbodyScore.primary}
                      secondary={bCopy.inbodyScore.secondary}
                      info={infoCopy.inbodyScore}
                    />
                    <Input
                      type="number"
                      step="1"
                      value={manualInBodyScore}
                      onChange={(e) => setManualInBodyScore(e.target.value)}
                      className="h-8 text-xs bg-white font-bold text-purple-950 border-purple-300 focus:border-purple-500 focus:ring-purple-500/20 hover:border-purple-400"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 5. Symmetry Analysis Group (Segmental BIA - H40) */}
            {manualModel === 'H40' && (
              <div className="rounded-xl border border-teal-200/90 bg-teal-50/30 p-3.5 space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between border-b border-teal-100 pb-2">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center justify-center w-6 h-6 rounded-md bg-teal-100 text-teal-800 shrink-0">
                      <GitCompare className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold text-teal-950">{gCopy.symmetryAnalysis}</span>
                    <span className="inline-flex items-center rounded-full bg-teal-100 px-2 py-0.5 text-[9px] font-semibold text-teal-800 border border-teal-200">
                      H40 Segmental Analysis
                    </span>
                  </div>
                  <span className="text-[10px] text-teal-700/80 font-medium">{gCopy.symmetryAnalysisSub}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-white rounded-md p-2.5 border border-stone-200">
                    <BilingualFieldLabel
                      primary={bCopy.upperLower.primary}
                      secondary={bCopy.upperLower.secondary}
                      info={infoCopy.upperLower}
                    />
                    <select
                      value={manualUpperLower}
                      onChange={(e) => setManualUpperLower(parseInt(e.target.value, 10))}
                      className="w-full h-8 text-xs rounded-md border border-teal-300 bg-white px-2 font-medium text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 hover:border-teal-400 cursor-pointer"
                    >
                      <option value={0}>{symCopy.upperLower.balanced}</option>
                      <option value={1}>{symCopy.upperLower.upperDeveloped}</option>
                      <option value={2}>{symCopy.upperLower.lowerDeveloped}</option>
                      <option value={3}>{symCopy.upperLower.imbalanced}</option>
                    </select>
                  </div>
                  <div className="bg-white rounded-md p-2.5 border border-stone-200">
                    <BilingualFieldLabel
                      primary={bCopy.upper.primary}
                      secondary={bCopy.upper.secondary}
                      info={infoCopy.upper}
                    />
                    <select
                      value={manualUpper}
                      onChange={(e) => setManualUpper(parseInt(e.target.value, 10))}
                      className="w-full h-8 text-xs rounded-md border border-teal-300 bg-white px-2 font-medium text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 hover:border-teal-400 cursor-pointer"
                    >
                      <option value={0}>{symCopy.segmental.balanced}</option>
                      <option value={1}>{symCopy.segmental.imbalanced}</option>
                    </select>
                  </div>
                  <div className="bg-white rounded-md p-2.5 border border-stone-200">
                    <BilingualFieldLabel
                      primary={bCopy.lower.primary}
                      secondary={bCopy.lower.secondary}
                      info={infoCopy.lower}
                    />
                    <select
                      value={manualLower}
                      onChange={(e) => setManualLower(parseInt(e.target.value, 10))}
                      className="w-full h-8 text-xs rounded-md border border-teal-300 bg-white px-2 font-medium text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 hover:border-teal-400 cursor-pointer"
                    >
                      <option value={0}>{symCopy.segmental.balanced}</option>
                      <option value={1}>{symCopy.segmental.imbalanced}</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                <span>ملاحظات سريرية</span>
                <span className="block text-[10px] text-stone-400 font-normal">Clinical Notes & Findings</span>
              </label>
              <Input
                type="text"
                placeholder="Optional clinical notes or context for this scan..."
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                className="h-8 text-xs bg-white border-stone-300 focus:border-emerald-600 focus:ring-emerald-500/20 hover:border-stone-400"
              />
            </div>

            <DialogFooter className="border-t border-stone-200 pt-3 flex items-center justify-between sm:justify-between w-full">
              {onBack ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onBack}
                  className="text-xs font-semibold flex items-center gap-1.5 text-slate-700 border-slate-300 hover:bg-slate-100"
                >
                  {locale === 'en' ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                  <span>{backLabel || (locale === 'en' ? 'Back' : 'رجوع')}</span>
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={handleClose} className="text-xs">
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                disabled={isPending}
                className="bg-[#1C3B2B] hover:bg-[#163023] text-white text-xs font-semibold gap-2"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Assessment</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
