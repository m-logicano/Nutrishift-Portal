'use client';

import React, { useMemo, useState, useTransition, useEffect } from 'react';
import {
  HeartPulse,
  Scale,
  Ruler,
  Activity,
  Lock,
  Loader2,
  Save,
  AlertCircle,
  Calculator,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  PatientSearchCombobox,
  type SelectedPatient,
} from '@/components/admin/PatientSearchCombobox';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';
import { recordQuickVitalsAction } from '@/actions/care';
import {
  computeVitalsPreview,
  isHighBloodPressure,
  isLowOxygenSaturation,
} from '@/modules/care/domain/vitals-classifier';
import type {
  VitalSignsRecord,
  VisceralRisk,
} from '@/modules/care/domain/vitals.types';
import type { AdminUiLocale } from '@/config/locale';

export interface PatientVitalSignsDialogTargetPatient {
  readonly id: string;
  readonly name: string;
  readonly phone?: string;
}

export interface PatientVitalSignsDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onBack?: () => void;
  readonly backLabel?: string;
  readonly patient?: PatientVitalSignsDialogTargetPatient | null;
  readonly appointmentId?: string | null;
  readonly initialVitals?: VitalSignsRecord | null;
  readonly onSaved?: (record: VitalSignsRecord) => void;
  readonly locale?: AdminUiLocale;
}

interface VitalsFormState {
  weightKg: string;
  heightCm: string;
  upperWaistCm: string;
  lowerWaistCm: string;
  manualMidWaistCm: string;
  bpSystolic: string;
  bpDiastolic: string;
  pulse: string;
  spo2: string;
  respiratoryRate: string;
  temperature: string;
  rbs: string;
  notes: string;
  inbodyFileUrl: string;
}

function toInputValue(value: number | null | undefined): string {
  return value != null && Number.isFinite(value) && value > 0 ? String(value) : '';
}

function resolveInitialManualMidWaist(vitals: VitalSignsRecord): string {
  const mid = vitals.midWaistCm;
  if (mid == null || !Number.isFinite(mid) || mid <= 0) return '';
  const hasBothBounds =
    vitals.upperWaistCm != null &&
    vitals.upperWaistCm > 0 &&
    vitals.lowerWaistCm != null &&
    vitals.lowerWaistCm > 0;
  if (hasBothBounds) {
    const computedAvg =
      Math.round(((vitals.upperWaistCm! + vitals.lowerWaistCm!) / 2) * 10) / 10;
    if (Math.abs(mid - computedAvg) < 0.05) return '';
  }
  return String(mid);
}

/**
 * Builds form string defaults from an existing vital signs record (or blanks for new entry).
 */
export function buildInitialVitalsFormState(
  initialVitals?: VitalSignsRecord | null
): VitalsFormState {
  if (!initialVitals) {
    return {
      weightKg: '',
      heightCm: '',
      upperWaistCm: '',
      lowerWaistCm: '',
      manualMidWaistCm: '',
      bpSystolic: '',
      bpDiastolic: '',
      pulse: '',
      spo2: '',
      respiratoryRate: '',
      temperature: '',
      rbs: '',
      notes: '',
      inbodyFileUrl: '',
    };
  }
  return {
    weightKg: toInputValue(initialVitals.weightKg),
    heightCm: toInputValue(initialVitals.heightCm),
    upperWaistCm: toInputValue(initialVitals.upperWaistCm),
    lowerWaistCm: toInputValue(initialVitals.lowerWaistCm),
    manualMidWaistCm: resolveInitialManualMidWaist(initialVitals),
    bpSystolic: toInputValue(initialVitals.bpSystolic),
    bpDiastolic: toInputValue(initialVitals.bpDiastolic),
    pulse: toInputValue(initialVitals.pulse),
    spo2: toInputValue(initialVitals.spo2),
    respiratoryRate: toInputValue(initialVitals.respiratoryRate),
    temperature: toInputValue(initialVitals.temperature),
    rbs: toInputValue(initialVitals.rbs),
    notes: initialVitals.notes ?? '',
    inbodyFileUrl: initialVitals.inbodyAttachmentUrl ?? '',
  };
}

function parseOptionalPositive(raw: string): number | undefined {
  const num = parseFloat(raw);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function parseOptionalInt(raw: string): number | undefined {
  const num = parseInt(raw, 10);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

export function PatientVitalSignsDialog({
  isOpen,
  onClose,
  onBack,
  backLabel,
  patient,
  appointmentId,
  initialVitals,
  onSaved,
  locale: propLocale,
}: PatientVitalSignsDialogProps) {
  const { locale: contextLocale } = useSafeLocale();
  const locale = propLocale || contextLocale || 'ar';
  const baseCopy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;
  const copy = {
    ...baseCopy,
    vitals: {
      ...baseCopy.vitals,
      ...baseCopy.vitals.drawer,
      drawerTitle: baseCopy.vitals.drawer.title,
      drawerSubtitle: baseCopy.vitals.drawer.subtitle,
      selectPatient: baseCopy.vitals.drawer.patientSelect,
      hypertensionWarning:
        locale === 'en' ? 'High Blood Pressure Warning' : 'تنبيه: ضغط دم مرتفع',
      units: {
        kg: locale === 'en' ? 'kg' : 'كجم',
        cm: locale === 'en' ? 'cm' : 'سم',
        mmHg: 'mmHg',
        mgDl: 'mg/dL',
        bpm: 'bpm',
        percent: '%',
        breathsMin: locale === 'en' ? 'breaths/min' : 'نَفَس/د',
        celsius: '°C',
      },
    },
  };

  // Selected patient state for unpinned/generic mode
  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(null);

  // Form Inputs
  const initialForm = useMemo(
    () => buildInitialVitalsFormState(initialVitals),
    [initialVitals]
  );
  const [weightKg, setWeightKg] = useState(initialForm.weightKg);
  const [heightCm, setHeightCm] = useState(initialForm.heightCm);
  const [upperWaistCm, setUpperWaistCm] = useState(initialForm.upperWaistCm);
  const [lowerWaistCm, setLowerWaistCm] = useState(initialForm.lowerWaistCm);
  const [manualMidWaistCm, setManualMidWaistCm] = useState(initialForm.manualMidWaistCm);
  const [bpSystolic, setBpSystolic] = useState(initialForm.bpSystolic);
  const [bpDiastolic, setBpDiastolic] = useState(initialForm.bpDiastolic);
  const [pulse, setPulse] = useState(initialForm.pulse);
  const [spo2, setSpo2] = useState(initialForm.spo2);
  const [respiratoryRate, setRespiratoryRate] = useState(initialForm.respiratoryRate);
  const [temperature, setTemperature] = useState(initialForm.temperature);
  const [rbs, setRbs] = useState(initialForm.rbs);
  const [notes, setNotes] = useState(initialForm.notes);
  const [inbodyFileUrl, setInbodyFileUrl] = useState(initialForm.inbodyFileUrl);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Populate or reset form when dialog opens or target/initial vitals change
  useEffect(() => {
    if (isOpen) {
      if (patient) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedPatient({
          patientId: patient.id,
          patientName: patient.name,
          email: '',
          phone: patient.phone || '',
        });
      } else {
        setSelectedPatient(null);
      }
      setWeightKg(initialForm.weightKg);
      setHeightCm(initialForm.heightCm);
      setUpperWaistCm(initialForm.upperWaistCm);
      setLowerWaistCm(initialForm.lowerWaistCm);
      setManualMidWaistCm(initialForm.manualMidWaistCm);
      setBpSystolic(initialForm.bpSystolic);
      setBpDiastolic(initialForm.bpDiastolic);
      setPulse(initialForm.pulse);
      setSpo2(initialForm.spo2);
      setRespiratoryRate(initialForm.respiratoryRate);
      setTemperature(initialForm.temperature);
      setRbs(initialForm.rbs);
      setNotes(initialForm.notes);
      setInbodyFileUrl(initialForm.inbodyFileUrl);
      setErrorMsg(null);
    }
  }, [isOpen, patient, initialForm]);

  // Derived Mid Waist calculation: (Upper + Lower) / 2
  const computedMidWaist = useMemo(() => {
    const u = parseOptionalPositive(upperWaistCm);
    const l = parseOptionalPositive(lowerWaistCm);
    if (u && l) {
      return Math.round(((u + l) / 2) * 10) / 10;
    }
    return null;
  }, [upperWaistCm, lowerWaistCm]);

  // Effective Mid Waist
  const effectiveMidWaist = useMemo(() => {
    const manual = parseOptionalPositive(manualMidWaistCm);
    if (manual) return manual;
    return computedMidWaist;
  }, [manualMidWaistCm, computedMidWaist]);

  // Live Anthropometrics & WHtR Preview
  const preview = useMemo(() => {
    return computeVitalsPreview({
      weightKg: parseOptionalPositive(weightKg),
      heightCm: parseOptionalPositive(heightCm),
      upperWaistCm: parseOptionalPositive(upperWaistCm),
      lowerWaistCm: parseOptionalPositive(lowerWaistCm),
      midWaistCm: effectiveMidWaist,
    });
  }, [weightKg, heightCm, upperWaistCm, lowerWaistCm, effectiveMidWaist]);

  // Blood Pressure & Oxygen Saturation Status Checks
  const sbpNum = parseOptionalInt(bpSystolic);
  const dbpNum = parseOptionalInt(bpDiastolic);
  const spo2Num = parseOptionalInt(spo2);
  const hasHighBp = isHighBloodPressure(sbpNum, dbpNum);
  const hasLowSpo2 = isLowOxygenSaturation(spo2Num);

  const riskLabelMap: Record<VisceralRisk, string> = {
    Normal: copy.vitals.risks.normal,
    Elevated: copy.vitals.risks.elevated,
    'High Risk': copy.vitals.risks.highRisk,
  };

  const activePatientId = patient?.id || selectedPatient?.patientId;
  const activePatientName = patient?.name || selectedPatient?.patientName;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedWeight = parseOptionalPositive(weightKg);
    const parsedHeight = parseOptionalPositive(heightCm);

    if (!activePatientId || !parsedWeight || !parsedHeight) {
      setErrorMsg(copy.errors.requiredFields);
      return;
    }

    startTransition(async () => {
      const res = await recordQuickVitalsAction({
        patientId: activePatientId,
        appointmentId: appointmentId || undefined,
        weightKg: parsedWeight,
        heightCm: parsedHeight,
        upperWaistCm: parseOptionalPositive(upperWaistCm),
        lowerWaistCm: parseOptionalPositive(lowerWaistCm),
        midWaistCm: effectiveMidWaist || undefined,
        bpSystolic: sbpNum,
        bpDiastolic: dbpNum,
        pulse: parseOptionalInt(pulse),
        spo2: spo2Num,
        respiratoryRate: parseOptionalInt(respiratoryRate),
        temperature: parseOptionalPositive(temperature),
        rbs: parseOptionalPositive(rbs),
        notes: notes.trim() || undefined,
        inbodyFileUrl: inbodyFileUrl.trim() || undefined,
      });

      if (!res.success || !res.data) {
        setErrorMsg(res.error || copy.vitals.toasts.vitalsSavedError);
        return;
      }

      onSaved?.({
        ...res.data,
        patientName: activePatientName || res.data.patientName,
      });
      onClose();
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl w-full max-h-[92vh] overflow-y-auto p-0 bg-white border border-slate-200 rounded-2xl shadow-2xl">
        {/* Header with Nutrishift Clinical Theme (#1C3B2B) */}
        <div className="bg-[#1C3B2B] text-white p-6 rounded-t-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="p-3 rounded-2xl bg-white/10 text-[#C59B48] shadow-inner">
                <HeartPulse className="w-7 h-7" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-white tracking-wide">
                  {copy.vitals.drawerTitle}
                </DialogTitle>
                <DialogDescription className="text-sm text-emerald-100/90 mt-1">
                  {copy.vitals.drawerSubtitle}
                </DialogDescription>
              </div>
            </div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-all cursor-pointer shadow-2xs"
                title={locale === 'en' ? 'Back' : 'رجوع'}
              >
                {locale === 'en' ? (
                  <ArrowLeft className="w-4 h-4 text-[#C59B48]" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-[#C59B48]" />
                )}
                <span>{backLabel || (locale === 'en' ? 'Back' : 'رجوع')}</span>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6">
          {/* Patient Identity Section: Locked Banner vs Search Combobox */}
          <div>
            {patient ? (
              <div className="flex items-center justify-between p-4 bg-emerald-50/90 border border-emerald-200/90 rounded-2xl shadow-2xs">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-[#1C3B2B] text-white flex items-center justify-center font-bold text-base shadow-2xs">
                    {patient.name.charAt(0)}
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-base flex items-center gap-2.5">
                      <span>{patient.name}</span>
                      <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-200/80 px-2.5 py-0.5 rounded-md border border-emerald-300/60">
                        {patient.id}
                      </span>
                    </div>
                    {patient.phone && (
                      <p className="text-sm text-slate-600 dir-ltr text-right mt-0.5">{patient.phone}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-emerald-900 bg-emerald-100/80 px-3.5 py-1.5 rounded-xl border border-emerald-300/80 font-semibold shadow-2xs">
                  <Lock className="w-4 h-4 text-emerald-700" />
                  <span>{copy.vitals.lockedPatientNotice}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-2 p-4 bg-slate-50/80 border border-slate-200 rounded-2xl">
                <label className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <span className="text-rose-500">*</span>
                  <span>{copy.vitals.selectPatient}</span>
                </label>
                <PatientSearchCombobox
                  selectedPatient={selectedPatient}
                  onSelect={setSelectedPatient}
                  allowCreate={true}
                  enableQuickCreate={true}
                  required
                />
              </div>
            )}
          </div>

          {/* Section 1: Anthropometrics */}
          <div className="border border-teal-200/90 rounded-2xl overflow-hidden shadow-2xs bg-white">
            <div className="bg-gradient-to-r from-teal-50 via-teal-50/70 to-emerald-50/40 border-b border-teal-200/80 px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-600 text-white shadow-2xs">
                  <Scale className="w-4 h-4" />
                </div>
                <span className="font-bold text-sm md:text-base text-teal-950">
                  {copy.vitals.sectionAnthropometrics}
                </span>
              </div>
              {preview?.bmi && (
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-teal-800">{copy.vitals.bmiResult}:</span>
                  <Badge variant="outline" className="font-mono text-sm font-bold bg-white text-teal-950 border-teal-300 px-3 py-0.5 shadow-2xs">
                    {preview.bmi}
                  </Badge>
                  <Badge className="bg-teal-700 hover:bg-teal-800 text-white text-xs px-2.5 py-0.5 font-bold shadow-2xs">
                    {locale === 'en' ? preview.bmiClass : preview.bmiClassArabic}
                  </Badge>
                </div>
              )}
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 bg-teal-50/10">
              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                  <span className="text-rose-500">*</span> {copy.vitals.weightLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="500"
                    placeholder="75.5"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    required
                    className="w-full h-11 px-3.5 pr-12 text-base font-mono bg-white border border-teal-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 hover:border-teal-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-3.5 top-3 text-sm font-bold text-slate-400">
                    {copy.vitals.units.kg}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                  <span className="text-rose-500">*</span> {copy.vitals.heightLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min="30"
                    max="250"
                    placeholder="172"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    required
                    className="w-full h-11 px-3.5 pr-12 text-base font-mono bg-white border border-teal-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 hover:border-teal-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-3.5 top-3 text-sm font-bold text-slate-400">
                    {copy.vitals.units.cm}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Abdominal Circumference Engine (Upper, Lower, Mid auto-calc) */}
          <div className="border border-emerald-200/90 rounded-2xl overflow-hidden shadow-2xs bg-white">
            <div className="bg-gradient-to-r from-emerald-50 via-emerald-50/70 to-teal-50/40 border-b border-emerald-200/80 px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-700 text-white shadow-2xs">
                  <Ruler className="w-4 h-4" />
                </div>
                <span className="font-bold text-sm md:text-base text-emerald-950">
                  {copy.vitals.sectionWaist}
                </span>
              </div>
              {preview?.whtr && (
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-emerald-800">{copy.vitals.whtrResult}:</span>
                  <Badge variant="outline" className="font-mono text-sm font-bold bg-white text-emerald-950 border-emerald-300 px-3 py-0.5 shadow-2xs">
                    {preview.whtr}
                  </Badge>
                  {preview.visceralRisk && (
                    <Badge
                      className={
                        preview.visceralRisk === 'High Risk'
                          ? 'bg-rose-600 text-white text-xs px-2.5 py-0.5 font-bold shadow-2xs'
                          : preview.visceralRisk === 'Elevated'
                            ? 'bg-amber-600 text-white text-xs px-2.5 py-0.5 font-bold shadow-2xs'
                            : 'bg-emerald-700 text-white text-xs px-2.5 py-0.5 font-bold shadow-2xs'
                      }
                    >
                      {riskLabelMap[preview.visceralRisk]}
                    </Badge>
                  )}
                </div>
              )}
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-5 bg-emerald-50/10">
              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                  {copy.vitals.upperWaistLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min="30"
                    max="200"
                    placeholder="82.0"
                    value={upperWaistCm}
                    onChange={(e) => setUpperWaistCm(e.target.value)}
                    className="w-full h-11 px-3.5 pr-12 text-base font-mono bg-white border border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 hover:border-emerald-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-3.5 top-3 text-sm font-bold text-slate-400">
                    {copy.vitals.units.cm}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                  {copy.vitals.lowerWaistLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min="30"
                    max="200"
                    placeholder="92.0"
                    value={lowerWaistCm}
                    onChange={(e) => setLowerWaistCm(e.target.value)}
                    className="w-full h-11 px-3.5 pr-12 text-base font-mono bg-white border border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 hover:border-emerald-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-3.5 top-3 text-sm font-bold text-slate-400">
                    {copy.vitals.units.cm}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-bold text-slate-800">
                    {copy.vitals.midWaistLabel}
                  </label>
                  <span className="text-xs text-[#C59B48] font-bold flex items-center gap-1.5 bg-amber-100/70 px-2 py-0.5 rounded-md border border-amber-300/50">
                    <Calculator className="w-3.5 h-3.5" />
                    <span>{copy.vitals.midWaistAutoCalc}</span>
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min="30"
                    max="200"
                    placeholder={computedMidWaist ? String(computedMidWaist) : '87.0'}
                    value={manualMidWaistCm || (computedMidWaist ? String(computedMidWaist) : '')}
                    onChange={(e) => setManualMidWaistCm(e.target.value)}
                    className="w-full h-11 px-3.5 pr-12 text-base font-mono bg-amber-50/60 border border-amber-300/90 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C59B48]/30 focus:border-[#C59B48] hover:border-amber-400 text-slate-900 font-bold shadow-2xs transition-colors"
                  />
                  <span className="absolute left-3.5 top-3 text-sm font-bold text-amber-800">
                    {copy.vitals.units.cm}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Medical Vitals (BP, RBS, Pulse, RR, Temp) */}
          <div className="border border-sky-200/90 rounded-2xl overflow-hidden shadow-2xs bg-white">
            <div className="bg-gradient-to-r from-sky-50 via-sky-50/70 to-indigo-50/40 border-b border-sky-200/80 px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-sky-700 text-white shadow-2xs">
                  <Activity className="w-4 h-4" />
                </div>
                <span className="font-bold text-sm md:text-base text-sky-950">
                  {copy.vitals.sectionMedical}
                </span>
              </div>
              {(hasHighBp || hasLowSpo2) && (
                <div className="flex flex-wrap items-center gap-2">
                  {hasHighBp && (
                    <Badge variant="destructive" className="text-xs px-2.5 py-1 font-bold flex items-center gap-1.5 bg-rose-600 text-white shadow-2xs animate-pulse">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{copy.vitals.hypertensionWarning}</span>
                    </Badge>
                  )}
                  {hasLowSpo2 && (
                    <Badge variant="destructive" className="text-xs px-2.5 py-1 font-bold flex items-center gap-1.5 bg-amber-600 text-white shadow-2xs animate-pulse">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{copy.vitals.lowSpo2Warning}</span>
                    </Badge>
                  )}
                </div>
              )}
            </div>

            <div className="p-5 grid grid-cols-2 md:grid-cols-4 gap-4 bg-sky-50/10">
              {/* BP Systolic */}
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {copy.vitals.bpSystolicLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="50"
                    max="260"
                    placeholder="120"
                    value={bpSystolic}
                    onChange={(e) => setBpSystolic(e.target.value)}
                    className="w-full h-11 px-3.5 pr-14 text-base font-mono bg-white border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600 hover:border-sky-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-3 top-3 text-xs font-semibold text-slate-400">
                    {copy.vitals.units.mmHg}
                  </span>
                </div>
              </div>

              {/* BP Diastolic */}
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {copy.vitals.bpDiastolicLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="30"
                    max="160"
                    placeholder="80"
                    value={bpDiastolic}
                    onChange={(e) => setBpDiastolic(e.target.value)}
                    className="w-full h-11 px-3.5 pr-14 text-base font-mono bg-white border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600 hover:border-sky-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-3 top-3 text-xs font-semibold text-slate-400">
                    {copy.vitals.units.mmHg}
                  </span>
                </div>
              </div>

              {/* RBS */}
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {copy.vitals.rbsLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="20"
                    max="600"
                    placeholder="105"
                    value={rbs}
                    onChange={(e) => setRbs(e.target.value)}
                    className="w-full h-11 px-3.5 pr-14 text-base font-mono bg-white border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600 hover:border-sky-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-2.5 top-3 text-xs font-semibold text-slate-400">
                    {copy.vitals.units.mgDl}
                  </span>
                </div>
              </div>

              {/* Pulse / HR */}
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {copy.vitals.pulseLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="30"
                    max="220"
                    placeholder="74"
                    value={pulse}
                    onChange={(e) => setPulse(e.target.value)}
                    className="w-full h-11 px-3.5 pr-14 text-base font-mono bg-white border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600 hover:border-sky-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-3 top-3 text-xs font-semibold text-slate-400">
                    {copy.vitals.units.bpm}
                  </span>
                </div>
              </div>

              {/* O2 Saturation (SpO2) */}
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {copy.vitals.spo2Label}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="1"
                    min={CARE_CONFIG.vitals.spo2.min}
                    max={CARE_CONFIG.vitals.spo2.max}
                    placeholder="98"
                    value={spo2}
                    onChange={(e) => setSpo2(e.target.value)}
                    className={`w-full h-11 px-3.5 pr-10 text-base font-mono bg-white border rounded-xl focus:outline-none focus:ring-2 text-slate-900 shadow-2xs transition-colors ${
                      hasLowSpo2
                        ? 'border-amber-500 focus:ring-amber-500/20 focus:border-amber-600 hover:border-amber-600'
                        : 'border-sky-300 focus:ring-sky-500/20 focus:border-sky-600 hover:border-sky-400'
                    }`}
                  />
                  <span className="absolute left-3 top-3 text-xs font-semibold text-slate-400">
                    {copy.vitals.units.percent}
                  </span>
                </div>
              </div>

              {/* Respiratory Rate */}
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {copy.vitals.respiratoryRateLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="6"
                    max="60"
                    placeholder="16"
                    value={respiratoryRate}
                    onChange={(e) => setRespiratoryRate(e.target.value)}
                    className="w-full h-11 px-3.5 pr-14 text-base font-mono bg-white border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600 hover:border-sky-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-2.5 top-3 text-xs font-semibold text-slate-400">
                    {copy.vitals.units.breathsMin}
                  </span>
                </div>
              </div>

              {/* Temperature */}
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {copy.vitals.temperatureLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="32"
                    max="43"
                    placeholder="36.8"
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    className="w-full h-11 px-3.5 pr-12 text-base font-mono bg-white border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600 hover:border-sky-400 text-slate-900 shadow-2xs transition-colors"
                  />
                  <span className="absolute left-3 top-3 text-xs font-semibold text-slate-400">
                    {copy.vitals.units.celsius}
                  </span>
                </div>
              </div>

              {/* InBody URL (optional) */}
              <div className="col-span-2 md:col-span-1">
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {copy.vitals.inbodyUrlLabel}
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={inbodyFileUrl}
                  onChange={(e) => setInbodyFileUrl(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm bg-white border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600 hover:border-sky-400 text-slate-900 shadow-2xs transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Clinical Notes */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs bg-white">
            <div className="bg-slate-100/90 border-b border-slate-200 px-5 py-3 flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-slate-700 text-white shadow-2xs">
                <HeartPulse className="w-4 h-4" />
              </div>
              <span className="text-sm md:text-base font-bold text-slate-900">
                {copy.vitals.notesLabel}
              </span>
            </div>
            <div className="p-4 bg-white">
              <textarea
                rows={3}
                placeholder="ملاحظات سريرية، شكاوى هضمية، أو قياسات إضافية..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-3.5 text-base bg-slate-50/50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B] hover:border-slate-400 text-slate-900 resize-none shadow-2xs transition-colors"
              />
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-center gap-2.5 p-4 text-sm font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-2xl">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-5 border-t border-slate-200">
            {onBack ? (
              <Button
                type="button"
                variant="outline"
                onClick={onBack}
                disabled={isPending}
                className="h-11 px-5 text-sm font-semibold text-slate-700 border-slate-300 hover:bg-slate-100 rounded-xl cursor-pointer flex items-center gap-2"
              >
                {locale === 'en' ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                <span>{backLabel || (locale === 'en' ? 'Back' : 'رجوع')}</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isPending}
                className="h-11 px-5 text-sm font-semibold text-slate-700 border-slate-300 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                {copy.vitals.cancelBtn}
              </Button>
            )}
            <Button
              type="submit"
              disabled={isPending || !activePatientId}
              className="h-11 px-7 text-sm font-bold bg-[#1C3B2B] hover:bg-[#152e22] text-white shadow-sm flex items-center gap-2.5 rounded-xl cursor-pointer"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{copy.vitals.saving}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 text-[#C59B48]" />
                  <span>{copy.vitals.saveBtn}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
