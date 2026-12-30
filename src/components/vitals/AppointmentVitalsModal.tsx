'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  HeartPulse,
  Activity,
  Plus,
  Clock,
  User,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Scale,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { CARE_COPY } from '@/copy/care';
import { CARE_CONFIG } from '@/config/care';
import { isLowOxygenSaturation } from '@/modules/care/domain/vitals-classifier';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { PatientVitalSignsDialog } from '@/components/admin/care/PatientVitalSignsDialog';
import { AppointmentPatientTrigger } from '@/components/admin/appointments/AppointmentPatientTrigger';
import type {
  AppointmentVitalsModalProps,
} from '../../../specs/092-patient-vitals-modal/contracts/appointment-vitals.contract';
import type { VitalSignsRecord } from '@/modules/care/domain/vitals.types';

export function AppointmentVitalsModal({
  target,
  isOpen,
  onClose,
  locale = 'ar',
  onVitalsUpdated,
  onOpenInBody,
}: AppointmentVitalsModalProps) {
  const isAr = locale === 'ar';
  const copy = (isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en).vitals;
  const drawerCopy = (isAr ? CARE_COPY.ar : CARE_COPY.en).vitals.drawer;

  const [appointmentVitals, setAppointmentVitals] = useState<VitalSignsRecord | null>(null);
  const [patientHistory, setPatientHistory] = useState<VitalSignsRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sub-dialog state for recording/updating vitals
  const [isEntryDialogOpen, setIsEntryDialogOpen] = useState(false);

  // Load vitals handler (HTTP GET Route Handler — Rule 15 compliant, never triggers RSC revalidation loops)
  const loadVitals = useCallback(
    async (apptId: string, patId: string, signal?: AbortSignal) => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const response = await fetch(
          CARE_CONFIG.api.appointmentVitals(apptId, patId),
          { signal, cache: 'no-store' }
        );
        const res = (await response.json()) as {
          success?: boolean;
          data?: {
            appointmentVitals: VitalSignsRecord | null;
            patientHistory: VitalSignsRecord[];
          };
          error?: string;
        };
        if (signal?.aborted) return;
        if (response.ok && res.success && res.data) {
          setAppointmentVitals(res.data.appointmentVitals);
          setPatientHistory(res.data.patientHistory);
        } else {
          setErrorMsg(res.error || 'Failed to load appointment vitals');
        }
      } catch (err) {
        if (signal?.aborted) return;
        console.error('[AppointmentVitalsModal] Error fetching vitals:', err);
        setErrorMsg(err instanceof Error ? err.message : 'Error fetching vitals');
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!isOpen || !target) {
      return;
    }

    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadVitals(target.appointmentId, target.patientId, controller.signal);

    return () => {
      controller.abort();
    };
  }, [isOpen, target, loadVitals]);

  if (!isOpen || !target) return null;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-5xl w-full max-h-[92vh] overflow-y-auto p-0 bg-white border border-slate-200 rounded-2xl shadow-2xl">
          {/* Header with Nutrishift Clinical Palette */}
          <div className="bg-[#1C3B2B] text-white p-6 rounded-t-2xl shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="p-3 rounded-2xl bg-white/10 text-[#C59B48] shadow-inner">
                  <HeartPulse className="w-7 h-7" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold text-white tracking-wide">
                    {copy.modalTitle}
                  </DialogTitle>
                  <DialogDescription className="text-sm text-emerald-100/90 mt-1">
                    {copy.modalSubtitle}
                  </DialogDescription>
                </div>
              </div>
            </div>

            {/* Target Appointment Metadata Strip */}
            <div className="mt-5 pt-3.5 border-t border-white/10 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div className="flex items-center gap-2 text-emerald-100">
                <User className="w-4 h-4 text-[#C59B48] shrink-0" />
                <AppointmentPatientTrigger
                  patientId={target.patientId}
                  patientName={target.patientName}
                  locale={locale}
                  className="font-bold text-white hover:text-[#E7C67A] text-base truncate"
                />
              </div>
              <div className="flex items-center gap-2 text-emerald-100">
                <span className="font-mono text-xs font-bold text-[#C59B48] bg-white/15 px-2.5 py-1 rounded-md border border-white/10">
                  {target.patientId}
                </span>
              </div>
              <div className="flex items-center gap-2 text-emerald-100">
                <Calendar className="w-4 h-4 text-[#C59B48] shrink-0" />
                <span className="font-medium">{target.appointmentDate}</span>
              </div>
              {target.doctorName && (
                <div className="flex items-center gap-2 text-emerald-100 truncate">
                  <Activity className="w-4 h-4 text-[#C59B48] shrink-0" />
                  <span className="font-medium truncate">{target.doctorName}</span>
                </div>
              )}
            </div>
          </div>

          <div className="p-6 md:p-8 space-y-6">
            {isLoading ? (
              <div className="py-14 flex flex-col items-center justify-center gap-3.5 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-[#1C3B2B]" />
                <span className="text-sm font-semibold">جاري تحميل القياسات الحيوية للموعد...</span>
              </div>
            ) : errorMsg ? (
              <div className="flex items-center gap-2.5 p-4 text-sm font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-2xl">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            ) : (
              <>
                {/* Section 1: Appointment-Specific Vitals */}
                <div className="rounded-2xl border border-emerald-200/90 bg-white overflow-hidden shadow-2xs">
                  <div className="bg-gradient-to-r from-emerald-100/90 via-emerald-50 to-teal-50/40 border-b border-emerald-200/80 px-5 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-emerald-700 text-white shadow-2xs">
                        <HeartPulse className="w-4 h-4" />
                      </div>
                      <span className="font-bold text-sm md:text-base text-emerald-950">
                        {copy.appointmentVitalsTitle}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {onOpenInBody && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            onClose();
                            onOpenInBody();
                          }}
                          className="h-9 px-3.5 text-xs font-bold text-amber-900 border-amber-300 bg-amber-50 hover:bg-amber-100 flex items-center gap-1.5 rounded-xl cursor-pointer shadow-2xs"
                        >
                          <Scale className="w-4 h-4 text-amber-700" />
                          <span>{copy.openInBodyModal}</span>
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setIsEntryDialogOpen(true)}
                        className="h-9 px-4 text-xs font-bold bg-[#1C3B2B] hover:bg-[#152e22] text-white shadow-2xs flex items-center gap-1.5 rounded-xl cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-[#C59B48]" />
                        <span>
                          {appointmentVitals
                            ? copy.updateAppointmentVitals
                            : copy.recordAppointmentVitalsNow}
                        </span>
                      </Button>
                    </div>
                  </div>

                  {appointmentVitals ? (
                    <div className="space-y-4">
                      <div className="p-5 pb-0 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm font-bold text-emerald-950 bg-emerald-100/70 px-3 py-1 rounded-lg border border-emerald-300/60">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>{copy.appointmentVitalsRecorded}</span>
                        </div>
                        <span className="text-xs font-mono font-bold text-emerald-800">
                          {formatDateDDMMYYYY(appointmentVitals.recordedDate)}
                          {appointmentVitals.recordedTime ? ` - ${appointmentVitals.recordedTime}` : ''}
                        </span>
                      </div>

                      {/* Vitals Grid */}
                      <div className="p-5 pt-0 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div className="p-3.5 bg-teal-50/50 rounded-xl border border-teal-200 shadow-2xs">
                          <span className="text-xs font-bold text-teal-800 block mb-1">الوزن والطول</span>
                          <span className="font-extrabold text-slate-900 font-mono text-base">
                            {appointmentVitals.weightKg} كجم / {appointmentVitals.heightCm || '—'} سم
                          </span>
                        </div>

                        <div className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-200 shadow-2xs">
                          <span className="text-xs font-bold text-emerald-800 block mb-1">مؤشر الكتلة (BMI)</span>
                          <div className="flex items-center gap-2 font-mono">
                            <span className="font-extrabold text-teal-800 text-base">{appointmentVitals.bmi || '—'}</span>
                            {appointmentVitals.bmiClassification && (
                              <Badge variant="outline" className="text-xs font-bold bg-white text-emerald-900 border-emerald-300 shadow-2xs">
                                {appointmentVitals.bmiClassification}
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="p-3.5 bg-amber-50/50 rounded-xl border border-amber-200 shadow-2xs">
                          <span className="text-xs font-bold text-amber-800 block mb-1">محيط البطن (المتوسط)</span>
                          <span className="font-extrabold text-[#C59B48] font-mono text-base block">
                            {appointmentVitals.midWaistCm ? `${appointmentVitals.midWaistCm} سم` : '—'}
                          </span>
                          {(appointmentVitals.upperWaistCm || appointmentVitals.lowerWaistCm) && (
                            <span className="text-xs text-amber-900/80 font-medium mt-1 block">
                              علوي: {appointmentVitals.upperWaistCm || '—'} | سفلي: {appointmentVitals.lowerWaistCm || '—'}
                            </span>
                          )}
                        </div>

                        <div className="p-3.5 bg-rose-50/50 rounded-xl border border-rose-200 shadow-2xs">
                          <span className="text-xs font-bold text-rose-800 block mb-1">ضغط الدم والنبض</span>
                          <div className="font-mono font-extrabold text-slate-900 text-base">
                            {appointmentVitals.bpSystolic || appointmentVitals.bpDiastolic ? (
                              <span>{appointmentVitals.bpSystolic || '—'}/{appointmentVitals.bpDiastolic || '—'} mmHg</span>
                            ) : (
                              '—'
                            )}
                          </div>
                          {appointmentVitals.pulse && (
                            <span className="text-xs text-rose-700 font-mono font-bold mt-1 block">
                              نبض: {appointmentVitals.pulse} bpm
                            </span>
                          )}
                        </div>

                        {appointmentVitals.rbs && (
                          <div className="p-3.5 bg-amber-50/50 rounded-xl border border-amber-200 shadow-2xs">
                            <span className="text-xs font-bold text-amber-800 block mb-1">السكر العشوائي (RBS)</span>
                            <span className="font-extrabold text-amber-800 font-mono text-base">{appointmentVitals.rbs} mg/dL</span>
                          </div>
                        )}

                        {appointmentVitals.temperature && (
                          <div className="p-3.5 bg-blue-50/50 rounded-xl border border-blue-200 shadow-2xs">
                            <span className="text-xs font-bold text-blue-800 block mb-1">درجة الحرارة</span>
                            <span className="font-extrabold text-blue-800 font-mono text-base">{appointmentVitals.temperature} °C</span>
                          </div>
                        )}

                        {appointmentVitals.spo2 && (
                          <div
                            className={`p-3.5 rounded-xl border shadow-2xs ${
                              isLowOxygenSaturation(appointmentVitals.spo2)
                                ? 'bg-rose-50/70 border-rose-300'
                                : 'bg-cyan-50/50 border-cyan-200'
                            }`}
                          >
                            <span
                              className={`text-xs font-bold block mb-1 ${
                                isLowOxygenSaturation(appointmentVitals.spo2)
                                  ? 'text-rose-800'
                                  : 'text-cyan-800'
                              }`}
                            >
                              {drawerCopy.spo2Label}
                            </span>
                            <span
                              className={`font-extrabold font-mono text-base ${
                                isLowOxygenSaturation(appointmentVitals.spo2)
                                  ? 'text-rose-700'
                                  : 'text-cyan-800'
                              }`}
                            >
                              {appointmentVitals.spo2}%
                            </span>
                          </div>
                        )}

                        {appointmentVitals.respiratoryRate && (
                          <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200 shadow-2xs">
                            <span className="text-xs font-bold text-slate-700 block mb-1">معدل التنفس</span>
                            <span className="font-extrabold text-slate-800 font-mono text-base">{appointmentVitals.respiratoryRate} /دقيقة</span>
                          </div>
                        )}
                      </div>

                      {appointmentVitals.notes && (
                        <div className="m-5 mt-0 p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 shadow-2xs">
                          <span className="font-bold text-slate-900 block mb-1">ملاحظات سريرية:</span>
                          <p className="whitespace-pre-wrap">{appointmentVitals.notes}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/40 p-8 text-center space-y-3 m-5 shadow-2xs">
                      <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto shadow-2xs">
                        <HeartPulse className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-bold text-amber-950">{copy.appointmentVitalsPending}</h4>
                      <p className="text-xs text-amber-900/80 max-w-md mx-auto">
                        يمكنك تسجيل الوزن والضغط ومحيط البطن الآن لربطها مباشرة بهذا الموعد.
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setIsEntryDialogOpen(true)}
                        className="h-10 px-5 text-sm font-bold bg-[#1C3B2B] hover:bg-[#152e22] text-white shadow-2xs inline-flex items-center gap-2 rounded-xl cursor-pointer mt-1"
                      >
                        <Plus className="w-4 h-4 text-[#C59B48]" />
                        <span>{copy.recordAppointmentVitalsNow}</span>
                      </Button>
                    </div>
                  )}
                </div>

                {/* Section 2: Patient Historical Vitals */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                  <div className="bg-slate-100/90 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-slate-700 text-white shadow-2xs">
                        <Clock className="w-4 h-4" />
                      </div>
                      <span className="font-bold text-sm md:text-base text-slate-900">
                        {copy.historyTitle}
                      </span>
                      <Badge variant="outline" className="text-xs font-mono font-bold bg-white text-slate-800 border-slate-300 px-2 py-0.5">
                        {patientHistory.length}
                      </Badge>
                    </div>
                  </div>

                  <div className="p-5">
                    {patientHistory.length === 0 ? (
                      <div className="py-8 text-center text-sm font-medium text-slate-400 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                        {copy.noHistory}
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200/90 shadow-2xs">
                        <table className="w-full text-sm text-start">
                          <thead className="bg-slate-50 text-slate-800 font-bold border-b border-slate-200">
                            <tr>
                              <th className="py-3 ps-4 text-start">التاريخ</th>
                              <th className="py-3 text-start">الوزن</th>
                              <th className="py-3 text-start">BMI</th>
                              <th className="py-3 text-start">محيط البطن (متوسط)</th>
                              <th className="py-3 text-start">الضغط</th>
                              <th className="py-3 pe-4 text-start">النبض / السكر</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono text-sm">
                            {patientHistory.map((h) => (
                              <tr key={h.id} className="hover:bg-slate-50/80 transition-colors">
                                <td className="py-3 ps-4 font-bold text-slate-800">
                                  {formatDateDDMMYYYY(h.recordedDate)}
                                </td>
                                <td className="py-3 text-[#1C3B2B] font-extrabold">
                                  {h.weightKg ? `${h.weightKg} كجم` : '—'}
                                </td>
                                <td className="py-3 text-teal-700 font-extrabold">{h.bmi || '—'}</td>
                                <td className="py-3 text-slate-800 font-bold">
                                  {h.midWaistCm ? `${h.midWaistCm} سم` : '—'}
                                </td>
                                <td className="py-3 text-slate-800 font-bold">
                                  {h.bpSystolic || h.bpDiastolic ? `${h.bpSystolic || '—'}/${h.bpDiastolic || '—'}` : '—'}
                                </td>
                                <td className="py-3 pe-4 text-slate-700 font-medium">
                                  {h.pulse ? `HR:${h.pulse}` : ''}{' '}
                                  {h.spo2 ? `SpO2:${h.spo2}%` : ''}{' '}
                                  {h.rbs ? `RBS:${h.rbs}` : ''}
                                  {!h.pulse && !h.spo2 && !h.rbs ? '—' : ''}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end p-4 md:p-5 border-t border-slate-200 bg-slate-50/70 rounded-b-2xl">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-10 px-6 text-sm font-semibold text-slate-700 border-slate-300 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              إغلاق
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Embedded Quick Vitals Entry Dialog locked to this Patient & Appointment */}
      <PatientVitalSignsDialog
        isOpen={isEntryDialogOpen}
        onClose={() => setIsEntryDialogOpen(false)}
        onBack={() => setIsEntryDialogOpen(false)}
        backLabel={isAr ? 'رجوع لقياسات الموعد' : 'Back to Appointment Vitals'}
        patient={{ id: target.patientId, name: target.patientName }}
        appointmentId={target.appointmentId}
        initialVitals={appointmentVitals}
        onSaved={async (savedRecord) => {
          setIsEntryDialogOpen(false);
          setAppointmentVitals(savedRecord);
          await loadVitals(target.appointmentId, target.patientId);
          onVitalsUpdated?.();
        }}
        locale={locale}
      />
    </>
  );
}
