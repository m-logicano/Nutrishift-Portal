'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { Stethoscope, CheckCircle, AlertCircle, Loader2, Tag, Ticket, ChevronDown } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getClinicToday } from '@/lib/timezone';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import type { CatalogItem } from '@/modules/catalog/types';
import { getCatalogItemsAction } from '@/actions/catalog';
import { receptionBookAppointmentAction } from '@/actions/admin';
import { PatientSearchCombobox, type SelectedPatient } from './PatientSearchCombobox';
import { QuickPatientCreateDialog } from './QuickPatientCreateDialog';
import { ReceptionSlotGrid } from './ReceptionSlotGrid';

interface Props {
  defaults: ClinicDefaults;
}

type BookingStep = 'patient' | 'doctor-service' | 'slot' | 'confirm';

type BookingResult = {
  appointmentId: string;
  queueToken: number;
  serviceName: string;
  paidAmount: number;
  currency: string;
  scheduledTime: string;
};

const SERVICE_TYPE_LABELS: Record<string, string> = {
  consultation: 'كشف أولي',
  follow_up: 'متابعة دورية',
  inbody_scan: 'قياس InBody',
  package_session: 'جلسة باقة',
};

const SERVICE_TYPE_COLORS: Record<string, string> = {
  consultation: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  follow_up: 'text-teal-800 bg-teal-50 border-teal-200',
  inbody_scan: 'text-violet-800 bg-violet-50 border-violet-200',
  package_session: 'text-amber-800 bg-amber-50 border-amber-200',
};

export function QuickBookingForm({ defaults }: Props) {
  const [isPending, startTransition] = useTransition();

  // Step & flow
  const [step, setStep] = useState<BookingStep>('patient');
  const [result, setResult] = useState<BookingResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Patient
  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [prefillName, setPrefillName] = useState('');

  // Doctor
  const [practitionerId, setPractitionerId] = useState(
    defaults.activePractitioners[0]?.id || ''
  );

  // Service / Catalog
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [selectedCatalogItemId, setSelectedCatalogItemId] = useState('');

  // Slot
  const [selectedDate, setSelectedDate] = useState(() => getClinicToday());
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  // Notes
  const [notes, setNotes] = useState('');

  // Derived
  const selectedDoctor = defaults.activePractitioners.find((p) => p.id === practitionerId);
  const selectedItem = catalogItems.find((i) => i.id === selectedCatalogItemId);
  const canProceedFromPatient = !!selectedPatient;
  const canProceedFromService = !!practitionerId && !!selectedCatalogItemId;
  const canSubmit = canProceedFromPatient && canProceedFromService && !!selectedSlot;

  // Load catalog when doctor changes
  useEffect(() => {
    if (!practitionerId) return;
    setCatalogLoading(true);
    setSelectedCatalogItemId('');
    startTransition(async () => {
      const res = await getCatalogItemsAction();
      if (res.success) {
        setCatalogItems(res.items);
        // Auto-select first active item (consultation)
        const first = res.items.find((i) => i.service_type === 'consultation');
        if (first) setSelectedCatalogItemId(first.id);
      }
      setCatalogLoading(false);
    });
  }, [practitionerId]);

  const handlePatientSelect = (p: SelectedPatient | null) => {
    setSelectedPatient(p);
    if (p) setStep('doctor-service');
  };

  const handleCreateNew = () => {
    setPrefillName('');
    setCreateDialogOpen(true);
  };

  const handlePatientCreated = (p: SelectedPatient) => {
    setSelectedPatient(p);
    setCreateDialogOpen(false);
    setStep('doctor-service');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !practitionerId || !selectedCatalogItemId || !selectedSlot) return;
    setError(null);

    startTransition(async () => {
      const res = await receptionBookAppointmentAction({
        patientId: selectedPatient.patientId,
        patientName: selectedPatient.patientName,
        patientEmail: selectedPatient.email,
        practitionerId,
        catalogItemId: selectedCatalogItemId,
        appointmentDate: selectedDate,
        slotStartTime: selectedSlot,
        currency: 'EGP',
        notes: notes || undefined,
      });

      if (res.success) {
        setResult({
          appointmentId: res.appointmentId,
          queueToken: res.queueToken,
          serviceName: res.serviceName || selectedItem?.item_name || 'كشف',
          paidAmount: res.paidAmount,
          currency: res.currency,
          scheduledTime: res.scheduledTime,
        });
        // Reset form for next patient
        setStep('patient');
        setSelectedPatient(null);
        setSelectedSlot(null);
        setNotes('');
        setSelectedDate(getClinicToday());
      } else {
        setError(res.error || 'حدث خطأ أثناء تسجيل الموعد.');
      }
    });
  };

  const resetAll = () => {
    setResult(null);
    setError(null);
    setStep('patient');
    setSelectedPatient(null);
    setSelectedSlot(null);
    setNotes('');
    setSelectedDate(getClinicToday());
  };

  return (
    <>
      <Card className="bg-white border-slate-200/90 shadow-xs h-fit">
        <CardHeader className="border-b border-slate-100 pb-3.5">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base text-slate-900 flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-emerald-600" />
              حجز موعد فوري (الاستقبال)
            </CardTitle>
            <Badge variant="gold" className="text-[10px] font-mono px-2 py-0.5">
              {defaults.defaultAppointmentDurationMinutes} دقيقة
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-500 mt-0.5">
            الفرع: {defaults.defaultClinicBranch}
          </CardDescription>
        </CardHeader>

        <CardContent className="p-6 pt-5 space-y-5">
          {/* ── Success Banner ── */}
          {result && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="font-bold text-sm">تم تسجيل الموعد بنجاح!</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-emerald-900">
                <div className="bg-white/60 rounded-lg p-2 border border-emerald-100">
                  <div className="text-[10px] text-emerald-600 font-medium mb-0.5">رقم الموعد</div>
                  <div className="font-mono font-bold">{result.appointmentId}</div>
                </div>
                <div className="bg-white/60 rounded-lg p-2 border border-emerald-100">
                  <div className="text-[10px] text-emerald-600 font-medium mb-0.5 flex items-center gap-1">
                    <Ticket className="w-3 h-3" /> رقم الدور في الطابور
                  </div>
                  <div className="font-mono font-bold text-lg">#{result.queueToken}</div>
                </div>
                <div className="bg-white/60 rounded-lg p-2 border border-emerald-100">
                  <div className="text-[10px] text-emerald-600 font-medium mb-0.5">الخدمة</div>
                  <div className="font-semibold truncate">{result.serviceName}</div>
                </div>
                <div className="bg-white/60 rounded-lg p-2 border border-emerald-100">
                  <div className="text-[10px] text-emerald-600 font-medium mb-0.5">الرسوم المحتسبة</div>
                  <div className="font-mono font-bold">{result.paidAmount} {result.currency}</div>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetAll}
                className="w-full text-xs h-8"
              >
                حجز موعد آخر
              </Button>
            </div>
          )}

          {/* ── Error Banner ── */}
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* ── STEP 1: Patient ── */}
            <section className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 space-y-3.5">
              <div className="flex items-center gap-2">
                <div className={cn(
                  'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                  selectedPatient
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                )}>
                  {selectedPatient ? '✓' : '1'}
                </div>
                <span className="text-xs font-bold text-slate-700">بيانات المريض</span>
              </div>

              <PatientSearchCombobox
                selectedPatient={selectedPatient}
                onSelect={handlePatientSelect}
                onCreateNew={handleCreateNew}
              />

              {selectedPatient && (
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-3 py-2.5 text-xs space-y-0.5">
                  <div className="font-bold text-slate-900">{selectedPatient.patientName}</div>
                  <div className="text-slate-500 font-mono">{selectedPatient.patientId} · {selectedPatient.phone}</div>
                </div>
              )}
            </section>

            {/* ── STEP 2: Doctor & Service ── */}
            <section className={cn('p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 space-y-3.5 transition-all', !selectedPatient && 'opacity-40 pointer-events-none')}>
              <div className="flex items-center gap-2">
                <div className={cn(
                  'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0',
                  canProceedFromService
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                )}>
                  {canProceedFromService ? '✓' : '2'}
                </div>
                <span className="text-xs font-bold text-slate-700">الطبيب والخدمة</span>
              </div>

              {/* Practitioner Select */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                  الطبيب / الاستشاري *
                </label>
                <div className="relative">
                  <select
                    value={practitionerId}
                    onChange={(e) => setPractitionerId(e.target.value)}
                    className="w-full h-10 px-3.5 pl-9 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all cursor-pointer shadow-xs appearance-none font-sans"
                  >
                    {defaults.activePractitioners
                      .filter((p) => p.active)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.specialty})
                        </option>
                      ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                </div>
              </div>

              {/* Service Catalog */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-emerald-600" />
                  نوع الخدمة *
                </label>
                {catalogLoading || isPending ? (
                  <div className="h-10 rounded-xl border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-400 gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    جاري تحميل قائمة الخدمات...
                  </div>
                ) : catalogItems.length === 0 ? (
                  <div className="h-10 rounded-xl border border-dashed border-amber-200 bg-amber-50 flex items-center justify-center text-xs text-amber-700">
                    لم يتم تحميل قائمة الخدمات من ERPNext
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    {catalogItems.map((item) => {
                      const isSelected = item.id === selectedCatalogItemId;
                      const colorClass = SERVICE_TYPE_COLORS[item.service_type] ?? 'text-slate-800 bg-slate-50 border-slate-200';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedCatalogItemId(item.id)}
                          className={cn(
                            'p-2.5 rounded-xl border text-right transition-all text-xs',
                            isSelected
                              ? `${colorClass} ring-2 ring-offset-1 ring-current/30 shadow-sm font-bold`
                              : `${colorClass} opacity-70 hover:opacity-100`
                          )}
                        >
                          <div className="font-semibold truncate">
                            {SERVICE_TYPE_LABELS[item.service_type] || item.item_name}
                          </div>
                          <div className="font-mono text-[10px] mt-0.5 opacity-80">
                            {item.standard_rate_egp} EGP · {item.duration_minutes} دق
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* ── STEP 3: Date & Slot Grid ── */}
            <section className={cn('p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 space-y-3.5 transition-all', !canProceedFromService && 'opacity-40 pointer-events-none')}>
              <div className="flex items-center gap-2 mb-3">
                <div className={cn(
                  'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0',
                  selectedSlot
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                )}>
                  {selectedSlot ? '✓' : '3'}
                </div>
                <span className="text-xs font-bold text-slate-700">التاريخ والوقت</span>
              </div>

              <ReceptionSlotGrid
                practitionerId={practitionerId}
                durationMinutes={selectedItem?.duration_minutes ?? defaults.defaultAppointmentDurationMinutes}
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                selectedSlot={selectedSlot}
                onSlotSelect={setSelectedSlot}
              />
            </section>

            {/* ── Notes ── */}
            <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 space-y-2.5">
              <label className="text-xs font-semibold text-slate-700">ملاحظات (اختياري)</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي ملاحظات تخص المريض أو الزيارة..."
                rows={3}
                dir="rtl"
                maxLength={500}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 resize-none focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all font-sans leading-relaxed"
              />
            </div>

            {/* ── Summary & Submit ── */}
            {canSubmit && selectedItem && (
              <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100/80 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">المريض:</span>
                  <span className="font-semibold text-slate-900">{selectedPatient?.patientName}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">الطبيب:</span>
                  <span className="font-semibold text-slate-900">{selectedDoctor?.name}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">الخدمة:</span>
                  <span className="font-semibold text-slate-900">
                    {SERVICE_TYPE_LABELS[selectedItem.service_type] || selectedItem.item_name}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">الرسوم:</span>
                  <span className="font-mono font-bold text-emerald-900 text-sm">
                    {selectedItem.standard_rate_egp} EGP
                  </span>
                </div>
              </div>
            )}

            <Button
              type="submit"
              variant="default"
              disabled={isPending || !canSubmit}
              className="w-full h-12 text-sm font-bold shadow-xs gap-2.5"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري تسجيل الحجز...</span>
                </>
              ) : (
                <span>تأكيد وتسجيل الحجز</span>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* New Patient Dialog */}
      <QuickPatientCreateDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onCreated={handlePatientCreated}
        prefillName={prefillName}
      />
    </>
  );
}
