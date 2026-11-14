'use client';

import React, { useState, useEffect, useTransition, useCallback } from 'react';
import {
  User,
  Stethoscope,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Phone,
  Tag,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { getClinicToday, formatDateDDMMYYYY } from '@/lib/timezone';
import { isArabicLocale } from '@/lib/formatters/time';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import type { CatalogItem } from '@/modules/catalog/types';
import { ReceptionSlotGrid } from '@/components/admin/ReceptionSlotGrid';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import {
  getPublicServicesAction,
  getPublicAvailableSlotsAction,
  acquirePublicSlotLeaseAction,
  publicBookAppointmentAction,
} from '@/actions/public-booking';
import type { PublicBookingSuccess } from '../../../specs/020-public-booking-and-confirmation-toggle/contracts/public-booking.contract';
import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';
import type { DispatchStatus } from '@/modules/assessments/domain/assessment.types';

type PublicBookingSuccessState = PublicBookingSuccess & {
  patientId?: string;
  patientPhone?: string;
  assessmentUrl?: string;
  assessmentDispatchStatus?: DispatchStatus;
};

interface Props {
  defaults: ClinicDefaults;
  locale?: string;
}

export function PublicBookingWizard({ defaults, locale = 'ar' }: Props) {
  const isAr = isArabicLocale(locale);
  const copy = isAr ? APPOINTMENTS_COPY.ar.publicBooking : APPOINTMENTS_COPY.en.publicBooking;

  // Wizard Steps: 1: Doctor, 2: Service, 3: Slot, 4: Details, 5: Success
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [isSubmitting, startSubmitTransition] = useTransition();

  // Selection States
  const activeDoctors = defaults.activePractitioners.filter((p) => p.active);
  const [practitionerId, setPractitionerId] = useState<string>(() => {
    return activeDoctors[0]?.id || 'dr-mahmoud-mostafa';
  });

  const [services, setServices] = useState<CatalogItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState(() => getClinicToday());
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  // Patient Intake States
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [sex, setSex] = useState<'Female' | 'Male'>('Female');
  const [notes, setNotes] = useState('');

  // Validation & Error States
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<PublicBookingSuccessState | null>(null);

  // Selected Entities
  const selectedDoctor = activeDoctors.find((d) => d.id === practitionerId) || activeDoctors[0];
  const selectedService = services.find((s) => s.id === selectedServiceId);

  // Load public services on mount
  useEffect(() => {
    let isMounted = true;
    async function loadServices() {
      setServicesLoading(true);
      const res = await getPublicServicesAction();
      if (!isMounted) return;
      if (res.success && res.services.length > 0) {
        setServices(res.services);
        // Default to first consultation service
        const first = res.services.find((s) => s.service_type === 'consultation') || res.services[0];
        if (first) {
          setSelectedServiceId(first.id);
        }
      }
      setServicesLoading(false);
    }
    loadServices();
    return () => {
      isMounted = false;
    };
  }, []);

  // Handle Slot Selection with automatic 120s hold
  const handleSlotSelect = useCallback(
    (slot: string | null) => {
      setSelectedSlot(slot);
      if (slot && phone.trim().length >= 10) {
        acquirePublicSlotLeaseAction(
          practitionerId,
          selectedDate,
          slot,
          phone,
          selectedService?.duration_minutes ?? 30
        ).catch((err) => {
          console.warn('[PublicBookingWizard] Slot lease acquisition failed:', err);
        });
      }
    },
    [practitionerId, selectedDate, phone, selectedService?.duration_minutes]
  );

  // Step validations
  const canProceedStep1 = Boolean(practitionerId);
  const canProceedStep2 = Boolean(selectedServiceId);
  const canProceedStep3 = Boolean(selectedSlot);

  const isPhoneValid = /^(\+?20|0)?1[0125][0-9]{8}$/.test(phone.trim());
  const isNameValid = patientName.trim().length >= 2;
  const canSubmit = isNameValid && isPhoneValid && canProceedStep3;

  // Handle Appointment Submission
  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isNameValid) {
      setError(copy.validation.nameMin);
      return;
    }
    if (!isPhoneValid) {
      setError(copy.validation.phoneInvalid);
      return;
    }
    if (!practitionerId) {
      setError(copy.validation.doctorRequired);
      return;
    }
    if (!selectedServiceId) {
      setError(copy.validation.serviceRequired);
      return;
    }
    if (!selectedSlot) {
      setError(copy.validation.slotRequired);
      return;
    }

    startSubmitTransition(async () => {
      const res = await publicBookAppointmentAction({
        patientName: patientName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        sex,
        practitionerId,
        catalogItemId: selectedServiceId,
        appointmentDate: selectedDate,
        slotStartTime: selectedSlot,
        notes: notes.trim() || undefined,
      });

      if (res.success) {
        setSuccessData(res);
      } else {
        setError(res.error || 'حدث خطأ أثناء حجز الموعد. يرجى المحاولة مرة أخرى.');
      }
    });
  };

  const handleBookAnother = () => {
    setSuccessData(null);
    setError(null);
    setSelectedSlot(null);
    setPatientName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setCurrentStep(1);
    setSelectedDate(getClinicToday());
  };

  // ── SUCCESS CONFIRMATION RECEIPT ──
  if (successData) {
    const clinicWhatsappNumber = '201062088820';
    const whatsappMessage = encodeURIComponent(
      `مرحباً عيادات نوتري شفت، قمت بحجز موعد أونلاين:
- الاسم: ${successData.patientName}
- الطبيب: ${successData.practitionerName}
- الخدمة: ${successData.serviceName}
- التاريخ: ${formatDateDDMMYYYY(successData.appointmentDate)}
- الموعد: ${successData.formattedTime12h}
- رقم التسلسل: #${successData.queueToken}
- الرمز المرجعي: ${successData.appointmentId}
أرجو تأكيد الحضور، شكراً لكم.`
    );
    const whatsappUrl = `https://wa.me/${clinicWhatsappNumber}?text=${whatsappMessage}`;

    return (
      <div className="max-w-xl mx-auto py-8 px-4" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden text-center p-6 sm:p-8 space-y-6">
          {/* Success Icon */}
          <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto border border-emerald-100 shadow-xs">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-1.5">
            <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-200 text-xs px-3 py-1">
              {copy.badge}
            </Badge>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {copy.bookingSuccessTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
              {copy.bookingSuccessSubtitle}
            </p>
          </div>

          {/* Queue Sequence Token & Booking Code */}
          <div className="bg-gradient-to-br from-emerald-500 to-teal-700 text-white rounded-2xl p-5 shadow-lg space-y-1">
            <div className="text-xs uppercase tracking-wider text-emerald-100 font-semibold">
              {copy.queueNumberLabel}
            </div>
            <div className="text-4xl font-extrabold tracking-tight">
              #{successData.queueToken}
            </div>
            <div className="text-[11px] text-emerald-100 font-mono pt-1">
              {copy.appointmentCodeLabel}: {successData.appointmentId}
            </div>
          </div>

          {/* Booking Summary Table */}
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 text-xs space-y-2.5 text-right">
            <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
              <span className="text-slate-500">{copy.fullName}:</span>
              <span className="font-bold text-slate-900">{successData.patientName}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
              <span className="text-slate-500">{copy.stepDoctor}:</span>
              <span className="font-bold text-slate-900">{successData.practitionerName}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
              <span className="text-slate-500">{copy.stepService}:</span>
              <span className="font-bold text-slate-900">{successData.serviceName} ({successData.durationMinutes} د)</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
              <span className="text-slate-500">{copy.stepSlot}:</span>
              <span className="font-mono font-bold text-emerald-800 text-sm">
                {formatDateDDMMYYYY(successData.appointmentDate)} · {successData.formattedTime12h}
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-500">حالة التأكيد:</span>
              <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 font-semibold text-[11px]">
                قيد التأكيد (Pending ⏳)
              </Badge>
            </div>
          </div>

          {/* Status Notice */}
          <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs text-right flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold block">{copy.statusNotice}</span>
              <span className="text-[11px] text-amber-800 mt-0.5 block">
                سيقوم فريق الاستقبال بالتواصل معك هاتفياً عبر الرقم المسجل لتأكيد الحضور وترتيب تفاصيل الزيارة.
              </span>
            </div>
          </div>

          <AssessmentLinkActions
            variant="patient-cta"
            allowWhatsAppDispatch={false}
            appointmentId={successData.appointmentId}
            patientId={successData.patientId ?? ''}
            patientName={successData.patientName}
            patientPhone={successData.patientPhone}
            assessmentUrl={successData.assessmentUrl}
            dispatchStatus={successData.assessmentDispatchStatus}
            locale={isAr ? 'ar' : 'en'}
          />

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{copy.whatsappConfirmBtn}</span>
            </a>

            <Button
              type="button"
              variant="outline"
              onClick={handleBookAnother}
              className="w-full py-2.5 text-xs font-semibold rounded-xl text-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              <span>{copy.bookAnother}</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── MAIN BOOKING WIZARD ──
  return (
    <div className="max-w-2xl mx-auto py-6 sm:py-10 px-4" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Wizard Header */}
      <div className="text-center space-y-2 mb-6">
        <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-200 text-xs px-3 py-1 font-semibold">
          {copy.badge}
        </Badge>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          {copy.title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
          {copy.subtitle}
        </p>
      </div>

      {/* Wizard Progress Stepper */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2 mb-6 text-center select-none">
        {[
          { step: 1, label: copy.stepDoctor, icon: Stethoscope },
          { step: 2, label: copy.stepService, icon: Tag },
          { step: 3, label: copy.stepSlot, icon: Clock },
          { step: 4, label: copy.stepDetails, icon: User },
        ].map((item) => {
          const isActive = currentStep === item.step;
          const isDone = currentStep > item.step;
          return (
            <button
              key={item.step}
              type="button"
              disabled={item.step > currentStep}
              onClick={() => setCurrentStep(item.step as 1 | 2 | 3 | 4)}
              className={cn(
                'p-2 sm:p-2.5 rounded-xl border text-xs font-semibold transition-all flex flex-col items-center justify-center gap-1',
                isActive
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : isDone
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70'
                  : 'bg-white text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
              )}
            >
              <item.icon className="w-3.5 h-3.5" />
              <span className="text-[10px] sm:text-xs truncate max-w-[80px]">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Error Alert Banner */}
      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Card Content Container */}
      <Card className="rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden bg-white">
        <CardContent className="p-5 sm:p-7">
          {/* ══════════════════════════════════════════════════════ */}
          {/* STEP 1: PRACTITIONER SELECTION                         */}
          {/* ══════════════════════════════════════════════════════ */}
          {currentStep === 1 && (
            <div className="space-y-5 animate-in fade-in-50 duration-200">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">{copy.stepDoctorTitle}</h3>
                <p className="text-xs text-slate-500">{copy.stepDoctorDesc}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeDoctors.map((doc) => {
                  const isSelected = doc.id === practitionerId;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setPractitionerId(doc.id)}
                      className={cn(
                        'p-4 rounded-2xl border text-right transition-all flex items-start gap-3.5',
                        isSelected
                          ? 'bg-emerald-50/80 border-emerald-600 ring-2 ring-emerald-500/20 text-emerald-950 font-bold shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50/50'
                      )}
                    >
                      <div
                        className={cn(
                          'w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0',
                          isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                        )}
                      >
                        <Stethoscope className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-slate-900 leading-snug">{doc.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{doc.specialty}</div>
                        <div className="text-[10px] text-emerald-700 font-semibold mt-1.5 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                          <span>متاح للحجز الإلكتروني</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 flex justify-end">
                <Button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  disabled={!canProceedStep1}
                  className="px-6 h-11 text-xs font-bold rounded-xl gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <span>متابعة: اختيار نوع الكشف</span>
                  <ChevronLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                </Button>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════ */}
          {/* STEP 2: SERVICE SELECTION                              */}
          {/* ══════════════════════════════════════════════════════ */}
          {currentStep === 2 && (
            <div className="space-y-5 animate-in fade-in-50 duration-200">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">{copy.stepServiceTitle}</h3>
                <p className="text-xs text-slate-500">{copy.stepServiceDesc}</p>
              </div>

              {servicesLoading ? (
                <div className="h-32 flex flex-col items-center justify-center text-xs text-slate-400 gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                  <span>جاري تحميل الخدمات الطبية...</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto p-1">
                  {services.map((item) => {
                    const isSelected = item.id === selectedServiceId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedServiceId(item.id)}
                        className={cn(
                          'p-4 rounded-2xl border text-right transition-all flex flex-col justify-between gap-3',
                          isSelected
                            ? 'bg-emerald-50/80 border-emerald-600 ring-2 ring-emerald-500/20 text-emerald-950 font-bold shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50/50'
                        )}
                      >
                        <div className="space-y-1">
                          <div className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                            {item.item_name}
                          </div>
                          {item.description && (
                            <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                          <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{item.duration_minutes} دقيقة</span>
                          </span>
                          <span className="font-mono font-bold text-emerald-800 text-sm">
                            {item.standard_rate_egp} EGP
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="pt-3 flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(1)}
                  className="px-4 h-11 text-xs font-semibold rounded-xl text-slate-700"
                >
                  <ChevronRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180 mr-1" />
                  <span>رجوع</span>
                </Button>

                <Button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  disabled={!canProceedStep2}
                  className="px-6 h-11 text-xs font-bold rounded-xl gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <span>متابعة: اختيار الموعد</span>
                  <ChevronLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                </Button>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════ */}
          {/* STEP 3: SLOT PICKER (REAL-TIME RECEPTION PARITY)       */}
          {/* ══════════════════════════════════════════════════════ */}
          {currentStep === 3 && (
            <div className="space-y-5 animate-in fade-in-50 duration-200">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">{copy.stepSlotTitle}</h3>
                <p className="text-xs text-slate-500">{copy.stepSlotDesc}</p>
              </div>

              {/* Reception Slot Grid with Public Action & Anonymization */}
              <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/40">
                <ReceptionSlotGrid
                  practitionerId={practitionerId}
                  durationMinutes={selectedService?.duration_minutes ?? 30}
                  selectedDate={selectedDate}
                  onDateChange={setSelectedDate}
                  selectedSlot={selectedSlot}
                  onSlotSelect={handleSlotSelect}
                  isPublic={true}
                  fetchSlotsAction={getPublicAvailableSlotsAction}
                />
              </div>

              <div className="pt-3 flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(2)}
                  className="px-4 h-11 text-xs font-semibold rounded-xl text-slate-700"
                >
                  <ChevronRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180 mr-1" />
                  <span>رجوع</span>
                </Button>

                <Button
                  type="button"
                  onClick={() => setCurrentStep(4)}
                  disabled={!canProceedStep3}
                  className="px-6 h-11 text-xs font-bold rounded-xl gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <span>متابعة: بيانات المريض</span>
                  <ChevronLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                </Button>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════ */}
          {/* STEP 4: PATIENT DETAILS & FINAL CONFIRMATION           */}
          {/* ══════════════════════════════════════════════════════ */}
          {currentStep === 4 && (
            <form onSubmit={handleSubmitBooking} className="space-y-5 animate-in fade-in-50 duration-200">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">{copy.stepDetailsTitle}</h3>
                <p className="text-xs text-slate-500">{copy.stepDetailsDesc}</p>
              </div>

              {/* Booking Summary Pill */}
              <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/90 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-[10px]">الطبيب والخدمة:</span>
                  <span className="font-bold text-slate-900">{selectedDoctor?.name} · {selectedService?.item_name}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الموعد المختار:</span>
                  <span className="font-bold font-mono text-emerald-900">{formatDateDDMMYYYY(selectedDate)} · {selectedSlot}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الرسوم المقررة:</span>
                  <span className="font-bold font-mono text-emerald-800">{selectedService?.standard_rate_egp} EGP</span>
                </div>
              </div>

              {/* Form Fields */}
              <div className="space-y-3.5">
                {/* Full Name */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>{copy.fullName} *</span>
                  </label>
                  <Input
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder={copy.fullNamePlaceholder}
                    className="h-10 text-xs rounded-xl"
                    dir={isAr ? 'rtl' : 'ltr'}
                  />
                </div>

                {/* Mobile Phone & Gender */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{copy.phone} *</span>
                    </label>
                    <Input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={copy.phonePlaceholder}
                      className={cn(
                        'h-10 text-xs rounded-xl font-mono',
                        phone && !isPhoneValid && 'border-red-300 focus:ring-red-200'
                      )}
                      dir="ltr"
                    />
                    {phone && !isPhoneValid && (
                      <p className="text-[10px] text-red-600 mt-0.5">
                        {copy.validation.phoneInvalid}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">
                      {copy.gender}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSex('Female')}
                        className={cn(
                          'h-10 text-xs font-semibold rounded-xl border transition-all',
                          sex === 'Female'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        )}
                      >
                        {copy.female}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSex('Male')}
                        className={cn(
                          'h-10 text-xs font-semibold rounded-xl border transition-all',
                          sex === 'Male'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        )}
                      >
                        {copy.male}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Optional Email */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600">
                    {copy.email}
                  </label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={copy.emailPlaceholder}
                    className="h-10 text-xs rounded-xl"
                    dir="ltr"
                  />
                </div>

                {/* Optional Notes */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600">
                    {copy.notes}
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={copy.notesPlaceholder}
                    rows={2}
                    maxLength={500}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
                    dir={isAr ? 'rtl' : 'ltr'}
                  />
                </div>
              </div>

              {/* Privacy & Anti-Spam Notice */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>بياناتك الطبية محمية ومحفوظة بسرية تامة طبقاً للمعايير الطبية الدولية.</span>
              </div>

              {/* Footer Actions */}
              <div className="pt-3 flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(3)}
                  className="px-4 h-11 text-xs font-semibold rounded-xl text-slate-700"
                >
                  <ChevronRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180 mr-1" />
                  <span>رجوع</span>
                </Button>

                <Button
                  type="submit"
                  disabled={!canSubmit || isSubmitting}
                  className="px-6 h-11 text-xs font-bold rounded-xl gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{copy.submittingBtn}</span>
                    </>
                  ) : (
                    <span>{copy.submitBtn}</span>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
