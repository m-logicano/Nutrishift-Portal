'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { X, Activity, AlertCircle, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  PatientSearchCombobox,
  type SelectedPatient,
} from '@/components/admin/PatientSearchCombobox';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { recordQuickVitalsAction } from '@/actions/care';
import { computeVitalsPreview } from '@/modules/care/domain/vitals-classifier';
import type {
  VitalSignsRecord,
  VisceralRisk,
} from '@/modules/care/domain/vitals.types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (record: VitalSignsRecord) => void;
}

function parseOptionalPositive(raw: string): number | undefined {
  const num = parseFloat(raw);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function parseOptionalInt(raw: string): number | undefined {
  const num = parseInt(raw, 10);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

export function QuickVitalsEntryDrawer({ isOpen, onClose, onSaved }: Props) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;

  const [selectedPatient, setSelectedPatient] =
    useState<SelectedPatient | null>(null);
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [upperWaistCm, setUpperWaistCm] = useState('');
  const [lowerWaistCm, setLowerWaistCm] = useState('');
  const [bpSystolic, setBpSystolic] = useState('');
  const [bpDiastolic, setBpDiastolic] = useState('');
  const [notes, setNotes] = useState('');
  const [inbodyFileUrl, setInbodyFileUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const preview = useMemo(() => {
    return computeVitalsPreview({
      weightKg: parseOptionalPositive(weightKg),
      heightCm: parseOptionalPositive(heightCm),
      upperWaistCm: parseOptionalPositive(upperWaistCm),
      lowerWaistCm: parseOptionalPositive(lowerWaistCm),
    });
  }, [weightKg, heightCm, upperWaistCm, lowerWaistCm]);

  if (!isOpen) return null;

  const riskLabelMap: Record<VisceralRisk, string> = {
    Normal: copy.vitals.risks.normal,
    Elevated: copy.vitals.risks.elevated,
    'High Risk': copy.vitals.risks.highRisk,
  };

  const resetForm = () => {
    setSelectedPatient(null);
    setWeightKg('');
    setHeightCm('');
    setUpperWaistCm('');
    setLowerWaistCm('');
    setBpSystolic('');
    setBpDiastolic('');
    setNotes('');
    setInbodyFileUrl('');
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedWeight = parseOptionalPositive(weightKg);
    const parsedHeight = parseOptionalPositive(heightCm);
    if (!selectedPatient?.patientId || !parsedWeight || !parsedHeight) {
      setErrorMsg(copy.errors.requiredFields);
      return;
    }

    startTransition(async () => {
      const res = await recordQuickVitalsAction({
        patientId: selectedPatient.patientId,
        weightKg: parsedWeight,
        heightCm: parsedHeight,
        upperWaistCm: parseOptionalPositive(upperWaistCm),
        lowerWaistCm: parseOptionalPositive(lowerWaistCm),
        bpSystolic: parseOptionalInt(bpSystolic),
        bpDiastolic: parseOptionalInt(bpDiastolic),
        notes: notes.trim() || undefined,
        inbodyFileUrl: inbodyFileUrl.trim() || undefined,
      });

      if (!res.success || !res.data) {
        setErrorMsg(res.error || copy.vitals.toasts.vitalsSavedError);
        return;
      }

      onSaved?.({
        ...res.data,
        patientName: selectedPatient.patientName || res.data.patientName,
      });
      resetForm();
      onClose();
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-white h-full shadow-2xl border-r border-slate-200 flex flex-col">
        {/* Drawer Header */}
        <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-600" />
              <span>{copy.vitals.drawer.title}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {copy.vitals.drawer.subtitle}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0 text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <PatientSearchCombobox
              selectedPatient={selectedPatient}
              onSelect={setSelectedPatient}
              label={copy.vitals.drawer.patientSelect}
              required
              size="sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>{copy.vitals.drawer.weightLabel} *</span>
              <input
                type="number"
                step="0.1"
                min="1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>

            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>{copy.vitals.drawer.heightLabel} *</span>
              <input
                type="number"
                step="0.1"
                min="30"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>

            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>{copy.vitals.drawer.upperWaistLabel}</span>
              <input
                type="number"
                step="0.1"
                min="20"
                value={upperWaistCm}
                onChange={(e) => setUpperWaistCm(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>

            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>{copy.vitals.drawer.lowerWaistLabel}</span>
              <input
                type="number"
                step="0.1"
                min="20"
                value={lowerWaistCm}
                onChange={(e) => setLowerWaistCm(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>

            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>{copy.vitals.drawer.bpSystolicLabel}</span>
              <input
                type="number"
                min="40"
                max="300"
                value={bpSystolic}
                onChange={(e) => setBpSystolic(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>

            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>{copy.vitals.drawer.bpDiastolicLabel}</span>
              <input
                type="number"
                min="30"
                max="200"
                value={bpDiastolic}
                onChange={(e) => setBpDiastolic(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
          </div>

          {/* Instant Client-Side Clinical Metrics Preview */}
          {preview && (
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
              <div className="text-xs font-bold text-emerald-900">
                {copy.vitals.drawer.calculatedPreview}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-slate-600">
                    {copy.vitals.drawer.bmiResult}{' '}
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {preview.bmi ?? '—'}
                  </span>
                  {preview.bmiClassArabic && (
                    <span className="text-emerald-800 font-semibold mr-1.5">
                      ({preview.bmiClassArabic})
                    </span>
                  )}
                </div>
                {preview.whtr !== null && preview.visceralRisk && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-600">
                      {copy.vitals.drawer.whtrResult}{' '}
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {preview.whtr}
                    </span>
                    <Badge
                      variant="outline"
                      className="text-[10px] bg-white border-emerald-300 text-emerald-900"
                    >
                      {riskLabelMap[preview.visceralRisk]}
                    </Badge>
                  </div>
                )}
              </div>
            </div>
          )}

          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>{copy.vitals.drawer.inbodyUrlLabel}</span>
            <input
              type="url"
              value={inbodyFileUrl}
              onChange={(e) => setInbodyFileUrl(e.target.value)}
              placeholder="https://..."
              className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>{copy.vitals.drawer.notesLabel}</span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-2.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </label>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isPending}
            >
              {copy.vitals.drawer.cancelBtn}
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 font-bold"
            >
              {isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{copy.vitals.drawer.saveBtn}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
