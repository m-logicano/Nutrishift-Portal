'use client';

import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  CheckCircle2,
  CalendarDays,
  Clock,
  User,
  Stethoscope,
  Tag,
  Printer,
  Edit3,
  Trash2,
  Copy,
  Check,
  FileText,
  Building2,
  Sparkles,
  Loader2,
  X,
  AlertTriangle,
  RotateCcw,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { ReceptionSlotGrid } from './ReceptionSlotGrid';
import { AppointmentFeeDisplay } from './appointments/AppointmentFeeDisplay';
import { AppointmentPatientTrigger } from './appointments/AppointmentPatientTrigger';
import { formatTime12h } from '@/lib/formatters/time';
import {
  receptionCancelAppointmentAction,
  receptionRescheduleAppointmentAction,
} from '@/actions/admin';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';
import type { AppointmentFinancialSnapshot } from '@/modules/billing/types';
import type { Slot } from '@/modules/appointments/types';
import type { BookingMode } from '@/config/appointments';
import type { DispatchStatus } from '@/modules/assessments/domain/assessment.types';

export interface BookingSuccessData {
  appointmentId: string;
  queueToken?: number;
  bookingMode?: BookingMode;
  sequentialTurnNumber?: number;
  patientId: string;
  patientName: string;
  patientPhone?: string;
  patientEmail?: string;
  practitionerId: string;
  practitionerName: string;
  practitionerSpecialty?: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  serviceType?: string;
  appointmentDate: string;
  scheduledTime: string;
  paidAmount?: number;
  currency: string;
  notes?: string;
  branch: string;
  financialSnapshot?: AppointmentFinancialSnapshot;
  paymentWarning?: string;
  modality?: 'In-Clinic' | 'Telehealth';
  meetingLink?: string;
  assessmentUrl?: string;
  assessmentDispatchStatus?: DispatchStatus;
}

interface Props {
  booking: BookingSuccessData;
  defaults: ClinicDefaults;
  onViewDirectory?: () => void;
  onBookAnother: () => void;
}

export function BookingSuccessView({
  booking: initialBooking,
  onViewDirectory,
  onBookAnother,
}: Props) {
  const { t, locale } = useSafeLocale();
  const copy = locale === 'en' ? APPOINTMENTS_COPY.en : APPOINTMENTS_COPY.ar;
  const [booking, setBooking] = useState<BookingSuccessData>(initialBooking);
  const [copied, setCopied] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);
  const [cancelledReason, setCancelledReason] = useState<string>('');
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Reschedule Dialog State
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newDate, setNewDate] = useState(booking.appointmentDate);
  const [newSlot, setNewSlot] = useState<string | null>(null);
  const [newSlotMeta, setNewSlotMeta] = useState<Slot | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState('تعديل الموعد من موظف الاستقبال');
  const [isRescheduling, startRescheduleTransition] = useTransition();

  // Cancel Dialog State
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelPresetReason, setCancelPresetReason] = useState<'mistake' | 'patient_request' | 'conflict' | 'other'>('mistake');
  const [cancelCustomReason, setCancelCustomReason] = useState('');
  const [isCancelling, startCancelTransition] = useTransition();

  // 1-Click Copy Appointment ID
  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(booking.appointmentId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback if clipboard API is blocked
    }
  };

  // Print voucher / slip
  const handlePrint = () => {
    window.print();
  };

  // Confirm Reschedule
  const handleConfirmReschedule = () => {
    if (!newSlot) return;
    setActionNotice(null);

    startRescheduleTransition(async () => {
      const res = await receptionRescheduleAppointmentAction({
        appointmentId: booking.appointmentId,
        newDate,
        newSlotStartTime: newSlot,
        periodIndex: newSlotMeta?.periodIndex,
        reason: rescheduleReason.trim() || undefined,
        patientEmail: booking.patientEmail,
      });

      if (res.success) {
        setBooking((prev) => ({
          ...prev,
          appointmentId: res.newAppointmentId,
          queueToken: res.bookingSequenceNumber,
          bookingMode: res.bookingMode,
          sequentialTurnNumber: res.sequentialTurnNumber,
          appointmentDate: res.newDate,
          scheduledTime: res.newSlotStartTime,
        }));
        setRescheduleOpen(false);
        setActionNotice({
          type: 'success',
          message: 'تمت إعادة جدولة الموعد بنجاح وتحديث السجل!',
        });
      } else {
        setActionNotice({
          type: 'error',
          message: res.error || 'تعذر إعادة جدولة الموعد. يرجى اختيار موعد آخر.',
        });
      }
    });
  };

  // Confirm Cancellation
  const handleConfirmCancel = () => {
    setActionNotice(null);
    let resolvedReason = 'حُجز بالخطأ - إلغاء فوري من موظف الاستقبال';
    if (cancelPresetReason === 'patient_request') {
      resolvedReason = 'طلب المريض الإلغاء فوراً بعد الحجز';
    } else if (cancelPresetReason === 'conflict') {
      resolvedReason = 'تعارض في جدول العيادة أو المواعيد';
    } else if (cancelPresetReason === 'other' && cancelCustomReason.trim()) {
      resolvedReason = cancelCustomReason.trim();
    }

    startCancelTransition(async () => {
      const res = await receptionCancelAppointmentAction(booking.appointmentId, resolvedReason);
      if (res.success) {
        setIsCancelled(true);
        setCancelledReason(resolvedReason);
        setCancelOpen(false);
        setActionNotice({
          type: 'success',
          message: 'تم إلغاء الموعد بنجاح وحذفه من جدول اليوم.',
        });
      } else {
        setActionNotice({
          type: 'error',
          message: res.error || 'فشل إلغاء الموعد. يرجى المحاولة مرة أخرى.',
        });
      }
    });
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto animate-in fade-in-50 duration-300">
      {/* ── Status Feedback Notice ── */}
      {actionNotice && (
        <div
          className={cn(
            'p-3.5 rounded-xl border-2 text-xs font-semibold flex items-center justify-between gap-3 shadow-xs print:hidden',
            actionNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
              : 'bg-red-50 border-red-300 text-red-950'
          )}
        >
          <div className="flex items-center gap-2">
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="w-4.5 h-4.5 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle className="w-4.5 h-4.5 text-red-600 shrink-0" />
            )}
            <span className="leading-relaxed">{actionNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-slate-500 hover:text-slate-800 p-1 rounded-md"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── CANCELLED STATE VIEW ── */}
      {isCancelled ? (
        <Card className="bg-white border-2 border-red-200 shadow-md rounded-2xl overflow-hidden text-center p-6 sm:p-10 space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-700 mx-auto flex items-center justify-center shadow-inner border border-red-200">
            <Trash2 className="w-8 h-8 stroke-[2.2]" />
          </div>

          <div className="space-y-1.5 max-w-lg mx-auto">
            <Badge variant="outline" className="border-red-300 bg-red-50 text-red-800 text-[11px] px-3 py-0.5 font-bold">
              تم إلغاء الموعد
            </Badge>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              تم إلغاء الحجز بنجاح
            </h2>
            <p className="text-xs sm:text-sm font-normal text-slate-600 leading-relaxed">
              تم تحرير الموعد في جدول الطبيب فوراً، وتم حذف تسجيل الدور. السبب: <span className="font-semibold text-red-900">«{cancelledReason}»</span>
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 max-w-md mx-auto text-xs text-slate-700 space-y-1.5 font-mono">
            <div>كود الموعد: <strong className="text-slate-950">{booking.appointmentId}</strong></div>
            <div>المريض: <strong className="text-slate-950">{booking.patientName}</strong></div>
            <div>التاريخ والتوقيت: <strong className="text-slate-950">{booking.appointmentDate} ({booking.scheduledTime ? formatTime12h(booking.scheduledTime, { locale }) : ''})</strong></div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Button
              type="button"
              variant="default"
              onClick={onBookAnother}
              className="h-10 px-5 text-xs font-bold gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs"
            >
              <span>تسجيل موعد جديد الآن</span>
              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </Button>
            {onViewDirectory && (
              <Button
                type="button"
                variant="outline"
                onClick={onViewDirectory}
                className="h-10 px-4 text-xs font-semibold rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700"
              >
                <CalendarDays className="w-3.5 h-3.5 text-slate-500" />
                <span>العودة لجدول المواعيد</span>
              </Button>
            )}
          </div>
        </Card>
      ) : (
        /* ── ACTIVE CONFIRMED APPOINTMENT VIEW ── */
        <div className="space-y-5">
          {booking.paymentWarning && (
            <div
              role="alert"
              className="rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold text-amber-950">
                      {copy.bookingPaymentWarning.title}
                    </h2>
                    <p className="text-xs text-amber-900 mt-0.5">
                      {copy.bookingPaymentWarning.uncollectedNote}
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="bg-amber-100 text-amber-950 border-amber-400 text-[11px] font-bold self-start sm:self-center">
                  {copy.bookingPaymentWarning.unpaidBadge}
                </Badge>
              </div>
              <div className="text-xs font-mono text-rose-700 bg-white/90 border border-rose-200 rounded-lg px-3 py-2 break-words">
                {booking.paymentWarning}
              </div>
              {onViewDirectory && (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    onClick={onViewDirectory}
                    className="h-9 px-4 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl"
                  >
                    {copy.bookingPaymentWarning.collectRetryHint}
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* ── Top Hero Card ── */}
          <div className="bg-white rounded-2xl p-5 sm:p-6 border-2 border-slate-200 shadow-sm relative overflow-hidden print:p-0 print:border-none print:shadow-none">
            {/* Top subtle accent bar */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 print:hidden" />

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pt-1">
              {/* Start/Right: Success Check & Title */}
              <div className="flex items-start gap-3.5 sm:gap-4 flex-1">
                <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-600/20 print:border print:border-slate-400">
                  <CheckCircle2 className="w-7 h-7 stroke-[2.4]" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-950 border border-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                      <span>حجز مؤكد</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                      <Building2 className="w-3 h-3 text-slate-500" />
                      <span>{booking.branch}</span>
                    </span>
                  </div>

                  <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-snug">
                    {t.reception?.bookingSuccessTitle ?? 'تم تسجيل وتأكيد الحجز بنجاح!'}
                  </h1>
                </div>
              </div>

              {/* End/Left: PROMINENT QUEUE TICKET NUMBER */}
              {booking.queueToken ? (
                <div className="bg-gradient-to-b from-emerald-50 to-teal-50/70 border-2 border-emerald-400 rounded-2xl p-4 sm:p-5 text-center min-w-[170px] sm:min-w-[190px] shadow-xs flex flex-col items-center justify-center shrink-0 self-start lg:self-center">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-950 uppercase tracking-wide">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{t.reception?.queueNumber ?? 'رقم الدور في العيادة'}</span>
                  </div>
                  {/* Nicely scaled number */}
                  <div className="text-5xl sm:text-6xl font-black font-mono text-emerald-700 tracking-tight leading-none my-1.5 drop-shadow-2xs">
                    #{booking.queueToken}
                  </div>
                  <span className="inline-block text-[10px] font-bold text-emerald-950 bg-white border border-emerald-300 px-3 py-0.5 rounded-full shadow-2xs">
                    {booking.bookingMode === 'sequential'
                      ? (locale === 'en' ? 'Sequential Turn Ticket' : 'تذكرة الدور التسلسلي')
                      : 'تذكرة الكشف لليوم'}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* ── Main Appointment Voucher Card ── */}
          <Card className="bg-white border-2 border-slate-200 shadow-sm rounded-2xl overflow-hidden">
            {/* Voucher Reference Code Banner */}
            <div className="bg-slate-900 text-white p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-slate-400 font-medium">
                    كود الحجز المرجعي:
                  </div>
                  <div className="flex items-center gap-2.5 mt-0.5">
                    <span className="font-mono text-sm sm:text-base font-bold text-emerald-300 tracking-wide">
                      {booking.appointmentId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className={cn(
                        'px-2.5 py-0.5 text-[11px] rounded-md font-semibold transition-all flex items-center gap-1 border print:hidden',
                        copied
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700 hover:text-white'
                      )}
                      title="نسخ كود الموعد"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>نسخ الكود</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>مؤكد ومجدول (Scheduled)</span>
                </span>
              </div>
            </div>

            {/* Voucher Body: High-Contrast 6-Tile Grid */}
            <CardContent className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                {/* 1. Patient Information */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-all shadow-2xs space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 pb-1.5 border-b border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>بيانات المريض (Patient)</span>
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                      {booking.patientId}
                    </span>
                  </div>
                  <div>
                    <div className="font-bold text-sm sm:text-base text-slate-900 leading-snug">
                      <AppointmentPatientTrigger
                        patientId={booking.patientId}
                        patientName={booking.patientName}
                        patientPhone={booking.patientPhone}
                        patientEmail={booking.patientEmail}
                        className="font-bold text-sm sm:text-base text-slate-900 leading-snug"
                      />
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 mt-1 flex items-center gap-2">
                      <span>{booking.patientPhone || 'لا يوجد هاتف مسجل'}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Doctor & Specialty */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-all shadow-2xs space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 pb-1.5 border-b border-slate-100">
                    <Stethoscope className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>الطبيب المعالج والفرع</span>
                  </div>
                  <div>
                    <div className="font-bold text-sm sm:text-base text-slate-900 leading-snug">
                      {booking.practitionerName}
                    </div>
                    <div className="text-[11px] font-medium text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/80 mt-1 inline-block">
                      {booking.practitionerSpecialty || 'استشاري التغذية العلاجية والسمنة'}
                    </div>
                  </div>
                </div>

                {/* 3. Clinical Service */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-all shadow-2xs space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 pb-1.5 border-b border-slate-100">
                    <Tag className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>الخدمة والمدة السريرية</span>
                  </div>
                  <div>
                    <div className="font-bold text-sm text-slate-900 leading-snug">
                      {booking.serviceName}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-emerald-900 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded text-[10px]">
                        {booking.durationMinutes} دقيقة
                      </span>
                      <span className="text-slate-700">
                        {booking.serviceType === 'consultation' ? 'كشف واستشارة' : booking.serviceType === 'follow_up' ? 'متابعة دورية' : 'باقة علاجية'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Date & Time */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-50/70 border border-emerald-300 hover:border-emerald-400 transition-all shadow-2xs space-y-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-emerald-200/80">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-950">
                      <CalendarDays className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>{booking.modality === 'Telehealth' ? 'موعد الاستشارة أونلاين' : 'تاريخ وموعد الحضور'}</span>
                    </div>
                    {booking.modality === 'Telehealth' && (
                      <Badge variant="outline" className="text-[10px] bg-blue-50 text-blue-800 border-blue-300 font-bold px-1.5 py-0">
                        استشارة أونلاين
                      </Badge>
                    )}
                  </div>
                  <div>
                    <div className="font-mono font-bold text-sm sm:text-base text-emerald-950 leading-snug">
                      {booking.appointmentDate}
                    </div>
                    <div className="text-xs font-bold text-emerald-900 mt-1 flex items-center gap-1 font-mono">
                      <Clock className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{booking.scheduledTime ? formatTime12h(booking.scheduledTime, { locale }) : 'اليوم'}</span>
                    </div>
                  </div>
                  {booking.modality === 'Telehealth' && booking.meetingLink && (
                    <div className="pt-1.5 border-t border-emerald-200/60 text-[11px]">
                      <a
                        href={booking.meetingLink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-700 hover:text-blue-900 underline font-mono text-[11px] truncate block"
                      >
                        {booking.meetingLink}
                      </a>
                    </div>
                  )}
                </div>

                {/* 5. Fees & Billing */}
                <div
                  className={cn(
                    'p-3.5 sm:p-4 rounded-xl border transition-all shadow-2xs space-y-2',
                    booking.paymentWarning
                      ? 'bg-amber-50/50 border-amber-300'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  )}
                >
                  <div
                    className={cn(
                      'flex items-center gap-1.5 text-[11px] font-semibold pb-1.5 border-b',
                      booking.paymentWarning
                        ? 'text-amber-900 border-amber-200'
                        : 'text-slate-500 border-slate-100'
                    )}
                  >
                    <Sparkles
                      className={cn(
                        'w-3.5 h-3.5 shrink-0',
                        booking.paymentWarning ? 'text-amber-700' : 'text-emerald-600'
                      )}
                    />
                    <span>
                      {booking.paymentWarning ? copy.bookingPaymentWarning.feeLabel : 'الرسوم والدفع المسجل'}
                    </span>
                  </div>
                  <div>
                    <div
                      className={cn(
                        'font-mono font-bold text-lg sm:text-xl leading-snug',
                        booking.paymentWarning ? 'text-amber-800' : 'text-emerald-700'
                      )}
                    >
                      {booking.paymentWarning ? (
                        <span>
                          {booking.paidAmount !== undefined
                            ? `${booking.paidAmount} ${booking.currency}`
                            : (t.reception?.perCatalog ?? 'حسب التسعيرة')}
                        </span>
                      ) : booking.financialSnapshot ? (
                        <AppointmentFeeDisplay
                          grossFee={booking.financialSnapshot.serviceFeeGross}
                          discountAmount={booking.financialSnapshot.discountAmount}
                          netAmount={booking.financialSnapshot.netAmount}
                          paidAmount={booking.financialSnapshot.paidAmount}
                          paymentStatus={booking.financialSnapshot.paymentStatus}
                          currencyLabel={booking.currency}
                          size="lg"
                          netClassName="text-emerald-700"
                        />
                      ) : (
                        <span>
                          {booking.paidAmount !== undefined
                            ? `${booking.paidAmount} ${booking.currency}`
                            : (t.reception?.perCatalog ?? 'حسب التسعيرة')}
                        </span>
                      )}
                    </div>
                    <div
                      className={cn(
                        'text-[11px] mt-0.5',
                        booking.paymentWarning ? 'text-amber-800 font-semibold' : 'text-slate-500'
                      )}
                    >
                      {booking.paymentWarning ? copy.bookingPaymentWarning.unpaidBadge : 'مسجل في الاستقبال · دفع بالعيادة'}
                    </div>
                  </div>
                </div>

                {/* 6. Location / Clinic Unit */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-all shadow-2xs space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 pb-1.5 border-b border-slate-100">
                    <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>المقر وفرع الكشف</span>
                  </div>
                  <div>
                    <div className="font-bold text-sm text-slate-900 leading-snug">
                      {booking.branch}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      العيادة الرئيسية · عيادات التغذية السريرية
                    </div>
                  </div>
                </div>
              </div>

              {/* Optional Clinical Notes Box */}
              {booking.notes && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/90 space-y-1 text-xs">
                  <div className="font-semibold text-amber-950 flex items-center gap-1.5 text-[11px]">
                    <FileText className="w-3.5 h-3.5 text-amber-700" />
                    <span>ملاحظات موظف الاستقبال المسجلة للكشف:</span>
                  </div>
                  <p className="text-amber-950 leading-relaxed font-sans pr-5 text-xs">
                    {booking.notes}
                  </p>
                </div>
              )}

              {/* ── Financial Voucher Breakdown Receipt (FR-009) ── */}
              {booking.financialSnapshot && (
                <div className="p-4 rounded-xl bg-slate-50 border-2 border-dashed border-emerald-300 space-y-3 print:border-solid print:border-slate-400">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-800">إيصال المعاملة المالية (سند قبض)</span>
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px] font-bold px-2 py-0.2',
                          booking.financialSnapshot.paymentStatus === 'Paid' && 'border-emerald-500 bg-emerald-50 text-emerald-800',
                          booking.financialSnapshot.paymentStatus === 'Partially Paid' && 'border-blue-500 bg-blue-50 text-blue-800',
                          booking.financialSnapshot.paymentStatus === 'Unpaid' && 'border-amber-500 bg-amber-50 text-amber-800',
                          booking.financialSnapshot.paymentStatus === 'Insurance' && 'border-indigo-500 bg-indigo-50 text-indigo-800',
                          booking.financialSnapshot.paymentStatus === 'Free' && 'border-purple-500 bg-purple-50 text-purple-800'
                        )}
                      >
                        {booking.financialSnapshot.paymentStatus === 'Paid' && 'مسدد بالكامل'}
                        {booking.financialSnapshot.paymentStatus === 'Partially Paid' && 'سداد جزئي'}
                        {booking.financialSnapshot.paymentStatus === 'Unpaid' && 'مستحق في الاستقبال'}
                        {booking.financialSnapshot.paymentStatus === 'Insurance' && 'تأمين صحي'}
                        {booking.financialSnapshot.paymentStatus === 'Free' && 'مجاني (إعادة كشف)'}
                      </Badge>
                    </div>

                    {booking.financialSnapshot.paymentMode && (
                      <span className="text-[11px] font-semibold text-slate-600">
                        طريقة الدفع: {booking.financialSnapshot.paymentMode}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-mono">
                    <div className="p-2 bg-white rounded-lg border border-slate-200">
                      <span className="block text-[10px] text-slate-500 font-sans">الرسوم الأصلية</span>
                      <strong className="text-slate-900">{booking.financialSnapshot.serviceFeeGross} ج.م</strong>
                    </div>

                    <div className="p-2 bg-white rounded-lg border border-slate-200">
                      <span className="block text-[10px] text-slate-500 font-sans">الخصم المطبق</span>
                      <strong className="text-rose-600">-{booking.financialSnapshot.discountAmount} ج.م</strong>
                    </div>

                    <div className="p-2 bg-white rounded-lg border border-slate-200">
                      <span className="block text-[10px] text-slate-500 font-sans">الصافي المستحق</span>
                      <strong className="text-emerald-700">{booking.financialSnapshot.netAmount} ج.م</strong>
                    </div>

                    <div className="p-2 bg-white rounded-lg border border-slate-200">
                      <span className="block text-[10px] text-slate-500 font-sans">المسدد نقداً / إلكترونياً</span>
                      <strong className="text-slate-900">{booking.financialSnapshot.paidAmount} ج.م</strong>
                    </div>
                  </div>

                  {booking.financialSnapshot.referenceNo && (
                    <div className="text-[11px] text-slate-500 font-mono text-left rtl:text-right">
                      مرجع العملية / رقم إيصال POS: <strong>{booking.financialSnapshot.referenceNo}</strong>
                    </div>
                  )}
                </div>
              )}

              <AssessmentLinkActions
                variant="card"
                appointmentId={booking.appointmentId}
                patientId={booking.patientId}
                patientName={booking.patientName}
                patientPhone={booking.patientPhone}
                assessmentUrl={booking.assessmentUrl}
                dispatchStatus={booking.assessmentDispatchStatus}
              />

              {/* ── Action Buttons Toolbar ── */}
              <div className="pt-4 border-t border-slate-200 space-y-3 print:hidden">
                {/* Primary Actions Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {onViewDirectory && (
                      <Button
                        type="button"
                        variant="default"
                        onClick={onViewDirectory}
                        className="h-10 px-4 text-xs font-bold gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-all"
                      >
                        <CalendarDays className="w-4 h-4" />
                        <span>{t.reception?.viewInSchedule ?? 'عرض في جدول المواعيد'}</span>
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant="default"
                      onClick={onBookAnother}
                      className="h-10 px-4 text-xs font-bold gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white shadow-xs transition-all"
                    >
                      <span>{t.reception?.bookAnother ?? 'تسجيل موعد جديد +'}</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={handlePrint}
                      className="h-10 px-3.5 text-xs font-semibold gap-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 shadow-2xs transition-all"
                    >
                      <Printer className="w-4 h-4 text-slate-500" />
                      <span>طباعة التذكرة</span>
                    </Button>
                  </div>

                  {/* Secondary Correction Actions: Side by side */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Reschedule Button */}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setNewDate(booking.appointmentDate);
                        setNewSlot(null);
                        setRescheduleOpen(true);
                      }}
                      className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100 transition-all"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-indigo-700" />
                      <span>تعديل / إعادة جدولة</span>
                    </Button>

                    {/* Cancel / Created By Mistake Button */}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setCancelPresetReason('mistake');
                        setCancelCustomReason('');
                        setCancelOpen(true);
                      }}
                      className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-lg border border-red-200 bg-red-50/70 text-red-800 hover:bg-red-100 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-600" />
                      <span>إلغاء الموعد (حُجز بالخطأ)</span>
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          RESCHEDULE DIALOG MODAL
      ══════════════════════════════════════════════════════════ */}
      <Dialog.Root open={rescheduleOpen} onOpenChange={setRescheduleOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <Dialog.Content
            className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
            dir={locale === 'en' ? 'ltr' : 'rtl'}
          >
            {/* Header */}
            <div className="bg-gradient-to-l from-indigo-50 via-slate-50 to-white px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <RotateCcw className="w-4.5 h-4.5" />
                </div>
                <div>
                  <Dialog.Title className="text-base font-bold text-slate-900 leading-snug">
                    إعادة جدولة الموعد ({booking.appointmentId})
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                    اختر تاريخاً وموعداً جديداً للمريض: <strong className="text-slate-800">{booking.patientName}</strong>
                  </Dialog.Description>
                </div>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            {/* Content: Scrollable */}
            <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
              {/* Current Appointment Snapshot */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <span className="text-slate-500 block mb-0.5">الموعد الحالي:</span>
                  <span className="font-bold font-mono text-slate-900">
                    {booking.appointmentDate} · {booking.scheduledTime ? formatTime12h(booking.scheduledTime, { locale }) : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block mb-0.5">الطبيب:</span>
                  <span className="font-semibold text-slate-800">{booking.practitionerName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block mb-0.5">الخدمة والمدة:</span>
                  <span className="font-semibold text-slate-800">{booking.serviceName} ({booking.durationMinutes} دقيقة)</span>
                </div>
              </div>

              {/* Slot Selector Grid */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-800">
                  حدد التاريخ والموعد المتاح الجديد:
                </div>
                <ReceptionSlotGrid
                  practitionerId={booking.practitionerId}
                  durationMinutes={booking.durationMinutes}
                  selectedDate={newDate}
                  onDateChange={setNewDate}
                  selectedSlot={newSlot}
                  onSlotSelect={setNewSlot}
                  onSlotMetaSelect={setNewSlotMeta}
                />
              </div>

              {/* Optional Reason Input */}
              <div className="space-y-1.5 pt-1">
                <label className="text-xs font-semibold text-slate-700">
                  سبب إعادة الجدولة (يسجل في ملف الموعد):
                </label>
                <input
                  type="text"
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="سبب إعادة الجدولة..."
                  className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
              <Button
                type="button"
                variant="outline"
                disabled={isRescheduling}
                onClick={() => setRescheduleOpen(false)}
                className="text-xs h-9 px-3.5 rounded-lg border-slate-300 font-semibold"
              >
                إلغاء التراجع
              </Button>

              <Button
                type="button"
                variant="default"
                disabled={isRescheduling || !newSlot}
                onClick={handleConfirmReschedule}
                className="text-xs h-9 px-4 gap-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-bold"
              >
                {isRescheduling ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري تحديث الموعد...</span>
                  </>
                ) : (
                  <span>تأكيد الموعد الجديد</span>
                )}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ══════════════════════════════════════════════════════════
          CANCEL / CREATED BY MISTAKE DIALOG MODAL
      ══════════════════════════════════════════════════════════ */}
      <Dialog.Root open={cancelOpen} onOpenChange={setCancelOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <Dialog.Content
            className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-full max-w-lg bg-white rounded-2xl shadow-xl border border-red-200 overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
            dir={locale === 'en' ? 'ltr' : 'rtl'}
          >
            {/* Header */}
            <div className="bg-gradient-to-l from-red-50 via-slate-50 to-white px-6 py-4 border-b border-red-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shadow-xs">
                  <AlertTriangle className="w-4.5 h-4.5" />
                </div>
                <div>
                  <Dialog.Title className="text-base font-bold text-slate-900 leading-snug">
                    إلغاء الموعد وحذفه من جدول اليوم
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                    كود الموعد: <strong className="font-mono text-slate-900">{booking.appointmentId}</strong>
                  </Dialog.Description>
                </div>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            {/* Content */}
            <div className="p-5 sm:p-6 space-y-4">
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-950 leading-relaxed font-medium">
                <strong className="text-red-900 font-bold block mb-0.5">تنبيه لموظف الاستقبال:</strong>
                سيتم إلغاء هذا الموعد فوراً وحذفه من قائمة الانتظار، وإتاحة فترة الكشف للمرضى الآخرين.
              </div>

              <div className="space-y-2.5">
                <label className="text-xs font-bold text-slate-800 block">
                  حدد سبب الإلغاء:
                </label>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/40 cursor-pointer text-xs font-medium text-slate-800 transition-colors">
                    <input
                      type="radio"
                      name="cancelReason"
                      checked={cancelPresetReason === 'mistake'}
                      onChange={() => setCancelPresetReason('mistake')}
                      className="text-red-600 focus:ring-red-500 w-3.5 h-3.5"
                    />
                    <span>حُجز بالخطأ من موظف الاستقبال (Created by mistake)</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/40 cursor-pointer text-xs font-medium text-slate-800 transition-colors">
                    <input
                      type="radio"
                      name="cancelReason"
                      checked={cancelPresetReason === 'patient_request'}
                      onChange={() => setCancelPresetReason('patient_request')}
                      className="text-red-600 focus:ring-red-500 w-3.5 h-3.5"
                    />
                    <span>طلب المريض الإلغاء فوراً بعد التسجيل</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/40 cursor-pointer text-xs font-medium text-slate-800 transition-colors">
                    <input
                      type="radio"
                      name="cancelReason"
                      checked={cancelPresetReason === 'conflict'}
                      onChange={() => setCancelPresetReason('conflict')}
                      className="text-red-600 focus:ring-red-500 w-3.5 h-3.5"
                    />
                    <span>تعارض في جدول العيادة أو مواعيد الطبيب</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/40 cursor-pointer text-xs font-medium text-slate-800 transition-colors">
                    <input
                      type="radio"
                      name="cancelReason"
                      checked={cancelPresetReason === 'other'}
                      onChange={() => setCancelPresetReason('other')}
                      className="text-red-600 focus:ring-red-500 w-3.5 h-3.5"
                    />
                    <span>سبب آخر (مخصص)</span>
                  </label>
                </div>

                {cancelPresetReason === 'other' && (
                  <textarea
                    value={cancelCustomReason}
                    onChange={(e) => setCancelCustomReason(e.target.value)}
                    placeholder="اكتب سبب الإلغاء هنا..."
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-500/20 resize-none mt-1"
                  />
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={isCancelling}
                onClick={() => setCancelOpen(false)}
                className="text-xs h-9 px-3.5 rounded-lg border-slate-300 font-semibold"
              >
                تراجع وإبقاء الموعد
              </Button>

              <Button
                type="button"
                variant="default"
                disabled={isCancelling}
                onClick={handleConfirmCancel}
                className="text-xs h-9 px-4 gap-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                {isCancelling ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري إلغاء الموعد...</span>
                  </>
                ) : (
                  <span>نعم، تأكيد إلغاء الموعد الآن</span>
                )}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
