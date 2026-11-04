'use client';

import React, { useState, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, Calendar, Clock, Check, ChevronLeft, AlertCircle, Loader2 } from 'lucide-react';
import type { CatalogItem } from '@/modules/catalog/types';
import type { Slot, Appointment } from '@/modules/appointments/types';
import {
  getCatalogServicesAction,
  getAvailableSlotsAction,
  acquireSlotLeaseAction,
  releaseSlotLeaseAction,
  bookAppointmentAction,
} from '@/actions/appointments';
import { getClinicToday } from '@/lib/timezone';
import { formatTime12h } from '@/lib/formatters/time';

interface AppointmentBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBooked?: (appointment: Appointment) => void;
  defaultPractitionerId?: string;
}

export function AppointmentBookingModal({
  isOpen,
  onClose,
  onBooked,
  defaultPractitionerId = 'PRAC-001',
}: AppointmentBookingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Catalog items
  const [services, setServices] = useState<CatalogItem[]>([]);
  const [selectedService, setSelectedService] = useState<CatalogItem | null>(null);

  // Slot selection
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getClinicToday(new Date(Date.now() + 86400000))
  );
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [leasedSlotTime, setLeasedSlotTime] = useState<string | null>(null);

  // Form notes
  const [notes, setNotes] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<Appointment | null>(null);

  // Load catalog on open
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setError(null);
      setBookingSuccess(null);
      setSelectedService(null);
      setSelectedSlot(null);
      setLoading(true);

      getCatalogServicesAction()
        .then(res => {
          if (res.success && res.items.length > 0) {
            setServices(res.items);
          } else {
            // Fallback default services if catalog is empty in dev
            setServices([
              {
                id: 'CONS-STANDARD',
                item_code: 'CONS-STANDARD',
                item_name: 'جلسة استشارة تغذية سريرية شاملة',
                item_group: 'Services',
                description: 'تقييم سريري كامل مع وضع الخطة الغذائية الأولى',
                standard_rate_egp: 850,
                standard_rate_usd: 25,
                duration_minutes: 45,
                is_active: true,
                service_type: 'consultation',
                is_subscription_package: false,
              },
              {
                id: 'CONS-FOLLOWUP',
                item_code: 'CONS-FOLLOWUP',
                item_name: 'جلسة متابعة دورية وتعديل الخطة',
                item_group: 'Services',
                description: 'متابعة القياسات، مراجعة الالتزام وتحديث السعرات',
                standard_rate_egp: 450,
                standard_rate_usd: 15,
                duration_minutes: 30,
                is_active: true,
                service_type: 'follow_up',
                is_subscription_package: false,
              },
            ]);
          }
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  // Load slots when service or date changes in step 2
  useEffect(() => {
    if (step === 2 && selectedService) {
      setSlotsLoading(true);
      setError(null);

      getAvailableSlotsAction(
        defaultPractitionerId,
        selectedDate,
        selectedService.duration_minutes
      )
        .then(res => {
          if (res.success) {
            setSlots(res.slots);
          } else {
            setError(res.error);
          }
        })
        .finally(() => setSlotsLoading(false));
    }
  }, [step, selectedDate, selectedService, defaultPractitionerId]);

  // Handle slot selection & lease acquisition
  const handleSelectSlot = async (slot: Slot) => {
    if (!slot.isAvailable) return;

    const timeStr = slot.startTime.split('T')[1].slice(0, 5);

    // If another slot was previously leased, release it
    if (leasedSlotTime && leasedSlotTime !== timeStr) {
      await releaseSlotLeaseAction(defaultPractitionerId, selectedDate, leasedSlotTime);
    }

    const res = await acquireSlotLeaseAction(defaultPractitionerId, selectedDate, timeStr, selectedService?.duration_minutes || 30);
    if (res.success && res.leased) {
      setSelectedSlot(slot);
      setLeasedSlotTime(timeStr);
      setError(null);
    } else {
      setError('هذا الموعد تم حجزه أو حجزه مؤقتاً بواسطة مراجع آخر. يرجى اختيار موعد آخر.');
    }
  };

  // Submit booking
  const handleConfirmBooking = async () => {
    if (!selectedService || !selectedSlot) return;

    setLoading(true);
    setError(null);

    const timeStr = selectedSlot.startTime.split('T')[1].slice(0, 5);

    const res = await bookAppointmentAction({
      practitionerId: defaultPractitionerId,
      itemId: selectedService.id,
      date: selectedDate,
      startTime: timeStr,
      currency: 'EGP',
      notes: notes.trim() || undefined,
    });

    setLoading(false);

    if (res.success) {
      setBookingSuccess(res.appointment);
      onBooked?.(res.appointment);
    } else {
      setError(res.error || 'تعذر إتمام الحجز');
    }
  };

  const handleClose = () => {
    if (leasedSlotTime && !bookingSuccess) {
      releaseSlotLeaseAction(defaultPractitionerId, selectedDate, leasedSlotTime);
    }
    onClose();
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => !open && handleClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-[#0f172a] border border-slate-800 p-6 shadow-2xl text-right text-slate-100 font-cairo outline-none" dir="rtl">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#C59B48]/10 text-[#C59B48] flex items-center justify-center font-bold text-sm">
                {step}/3
              </div>
              <Dialog.Title className="text-lg font-bold">
                {step === 1 && 'اختر نوع الاستشارة'}
                {step === 2 && 'حدد التاريخ والموعد المناسب'}
                {step === 3 && 'تأكيد الحجز والتفاصيل'}
              </Dialog.Title>
            </div>
            <Dialog.Close className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Success Screen */}
          {bookingSuccess ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
                <Check className="w-8 h-8" />
              </div>
              <h4 className="text-xl font-bold text-slate-100">تم تأكيد حجز موعدك بنجاح!</h4>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                تم تسجيل موعدك في النظام وتخصيص الرقم #{bookingSuccess.queueToken} في قائمة الانتظار لهذا اليوم.
              </p>
              <div className="p-4 bg-slate-900/60 rounded-xl border border-slate-800 inline-block text-right text-xs space-y-1.5 text-slate-300">
                <p><strong>الخدمة:</strong> {bookingSuccess.serviceName}</p>
                <p><strong>التاريخ:</strong> {bookingSuccess.appointmentDate}</p>
                <p><strong>الوقت:</strong> {bookingSuccess.appointmentTime}</p>
              </div>
              <div>
                <button
                  onClick={handleClose}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl"
                >
                  العودة للبوابة
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* STEP 1: Select Service */}
              {step === 1 && (
                <div className="mt-4 space-y-3">
                  {loading ? (
                    <div className="py-12 flex justify-center items-center text-slate-400 gap-2">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>جاري تحميل الخدمات...</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {services.map(svc => (
                        <div
                          key={svc.id}
                          onClick={() => setSelectedService(svc)}
                          className={`p-4 rounded-xl border cursor-pointer transition-all ${
                            selectedService?.id === svc.id
                              ? 'border-[#C59B48] bg-[#C59B48]/10'
                              : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <h5 className="font-bold text-sm text-slate-100">{svc.item_name}</h5>
                              {svc.description && (
                                <p className="text-xs text-slate-400 mt-1">{svc.description}</p>
                              )}
                              <span className="text-[11px] text-slate-500 mt-2 block">
                                المدة المقدرة: {svc.duration_minutes} دقيقة
                              </span>
                            </div>
                            <div className="text-left font-bold text-sm text-[#C59B48]">
                              {svc.standard_rate_egp} ج.م
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-6 pt-4 border-t border-slate-800 flex justify-end">
                    <button
                      disabled={!selectedService}
                      onClick={() => setStep(2)}
                      className="px-5 py-2.5 bg-[#C59B48] hover:bg-[#b0883b] disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2"
                    >
                      التالي: تحديد الموعد
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Select Date & Slot */}
              {step === 2 && (
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                      اختر يوم الاستشارة
                    </label>
                    <input
                      type="date"
                      min={getClinicToday()}
                      value={selectedDate}
                      onChange={e => setSelectedDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-[#C59B48]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-slate-300 block">
                        الأوقات المتاحة لهذا اليوم
                      </label>
                      <div className="flex items-center gap-3 text-[11px] text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-400" />
                          متاح
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-amber-400" />
                          حجز مؤقت
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-slate-600" />
                          محجوز
                        </span>
                      </div>
                    </div>
                    {slotsLoading ? (
                      <div className="py-8 flex justify-center items-center text-slate-400 gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-xs">جاري فحص المواعيد المتاحة...</span>
                      </div>
                    ) : slots.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        لا توجد مواعيد متاحة في هذا اليوم، يرجى اختيار تاريخ آخر.
                      </p>
                    ) : (
                      <div className="space-y-4 max-h-[380px] overflow-y-auto p-1 pr-1.5">
                        {(() => {
                          const morningSlots = slots.filter(s => {
                            const time = s.startTime.split('T')[1]?.slice(0, 5) || '';
                            return time < '13:00';
                          });
                          const eveningSlots = slots.filter(s => {
                            const time = s.startTime.split('T')[1]?.slice(0, 5) || '';
                            return time >= '13:00';
                          });

                          const renderSlot = (s: Slot) => {
                            const timeLabel = formatTime12h(s.startTime, { locale: 'ar' });
                            const isSelected = selectedSlot?.startTime === s.startTime;
                            const isHeldByOther = !s.isAvailable && s.holdExpiresAt && s.holdExpiresAt > Date.now();

                            let btnClasses = '';
                            let subText = null;

                            if (isSelected) {
                              btnClasses = 'bg-[#C59B48] text-slate-950 border-[#C59B48] font-bold shadow-md';
                            } else if (s.isAvailable) {
                              btnClasses = 'bg-slate-900/60 hover:bg-slate-800 text-slate-200 border-slate-800 hover:border-emerald-500/40 hover:text-emerald-300';
                            } else if (isHeldByOther) {
                              btnClasses = 'bg-amber-500/10 text-amber-400 border-amber-500/30 border-dashed cursor-not-allowed opacity-80';
                              subText = <span className="text-[9px] block text-amber-400/80">مؤقت</span>;
                            } else {
                              btnClasses = 'bg-slate-900/20 text-slate-600 border-slate-800/40 cursor-not-allowed line-through';
                            }

                            return (
                              <button
                                key={s.startTime}
                                type="button"
                                disabled={(!s.isAvailable && !isSelected) || Boolean(isHeldByOther)}
                                onClick={() => handleSelectSlot(s)}
                                className={`py-2 px-2.5 rounded-lg text-xs font-mono font-medium border transition-all text-center flex flex-col items-center justify-center min-h-[44px] ${btnClasses}`}
                              >
                                <span>{timeLabel}</span>
                                {subText}
                              </button>
                            );
                          };

                          return (
                            <>
                              {morningSlots.length > 0 && (
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300 border-b border-slate-800/80 pb-1">
                                    <span>الفترة الصباحية (قبل 1:00 م)</span>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      {morningSlots.filter(s => s.isAvailable).length} متاح
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                    {morningSlots.map(renderSlot)}
                                  </div>
                                </div>
                              )}

                              {eveningSlots.length > 0 && (
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300 border-b border-slate-800/80 pb-1">
                                    <span>الفترة المسائية (بعد 1:00 م)</span>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      {eveningSlots.filter(s => s.isAvailable).length} متاح
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                    {eveningSlots.map(renderSlot)}
                                  </div>
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {leasedSlotTime && (
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] flex items-center justify-between">
                      <span>تم حجز الموعد ({formatTime12h(leasedSlotTime, { locale: 'ar' })}) مؤقتاً لمدة دقيقتين لإتمام الحجز</span>
                      <Clock className="w-3.5 h-3.5" />
                    </div>
                  )}

                  <div className="mt-6 pt-4 border-t border-slate-800 flex justify-between items-center">
                    <button
                      onClick={() => setStep(1)}
                      className="px-4 py-2 hover:bg-slate-800 text-slate-400 text-xs rounded-xl"
                    >
                      السابق
                    </button>
                    <button
                      disabled={!selectedSlot}
                      onClick={() => setStep(3)}
                      className="px-5 py-2.5 bg-[#C59B48] hover:bg-[#b0883b] disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2"
                    >
                      التالي: تأكيد البيانات
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Confirmation */}
              {step === 3 && (
                <div className="mt-4 space-y-4">
                  <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2 text-xs">
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">الخدمة:</span>
                      <span className="font-bold text-slate-200">{selectedService?.item_name}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">التاريخ:</span>
                      <span className="font-semibold text-slate-200">{selectedDate}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">الوقت:</span>
                      <span className="font-mono text-slate-200">
                        {formatTime12h(selectedSlot?.startTime, { locale: 'ar' })} ({selectedService?.duration_minutes} دقيقة)
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 text-sm font-bold">
                      <span className="text-slate-300">التكلفة الإجمالية:</span>
                      <span className="text-[#C59B48]">{selectedService?.standard_rate_egp} ج.م</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                      ملاحظات أو أسئلة ترغب بطرحها على الاستشاري (اختياري)
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      placeholder="مثال: أرغب في التركيز على تغذية مقاومة الإنسولين..."
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-[#C59B48]"
                    />
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-800 flex justify-between items-center">
                    <button
                      onClick={() => setStep(2)}
                      className="px-4 py-2 hover:bg-slate-800 text-slate-400 text-xs rounded-xl"
                    >
                      السابق
                    </button>
                    <button
                      disabled={loading}
                      onClick={handleConfirmBooking}
                      className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-lg"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          جاري تأكيد الحجز...
                        </>
                      ) : (
                        'تأكيد وحجز الموعد الآن'
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
