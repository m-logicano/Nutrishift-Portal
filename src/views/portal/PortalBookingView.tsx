'use client';

import React, { useState, useEffect, useTransition, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  User,
  Stethoscope,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Tag,
  ChevronRight,
  ChevronLeft,
  MessageCircle,
  RotateCcw,
  Sparkles,
  ArrowRight,
  UserCheck,
  Users,
  Lock,
  Search,
  Filter,
  Package,
  RefreshCw,
  Calendar,
  ShieldCheck,
  CreditCard,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { getClinicToday, formatDateDDMMYYYY } from '@/lib/timezone';
import { isArabicLocale, formatTime12h } from '@/lib/formatters/time';
import type { Slot } from '@/modules/appointments/types';
import { useLocale } from '@/lib/i18n/LocaleContext';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  PublicBookingInputSchema,
  type PublicBookingFormData,
} from '@/modules/appointments/domain/public-booking.validator';
import { ReceptionSlotGrid } from '@/components/admin/ReceptionSlotGrid';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { buildWhatsAppUrl, resolveClinicWhatsapp } from '@/lib/whatsapp/url-builder';
import {
  renderPortalInboundTemplate,
  type SerializedPortalTemplatesMap,
} from '@/lib/templates/render-client';
import {
  getPublicAvailableSlotsAction,
  acquirePublicSlotLeaseAction,
  publicBookAppointmentAction,
  getAppointmentPaymentProofAction,
  type PublicCatalogServiceItem,
} from '@/actions/public-booking';
import { CATALOG_CONFIG } from '@/config/catalog';
import { getCatalogDiscountsCopy } from '@/copy/catalog-discounts';
import type { EffectiveCatalogItem } from '@/modules/catalog/domain/contracts/booking-customization.contract';
import type { PublicBookingSuccess } from '../../../specs/020-public-booking-and-confirmation-toggle/contracts/public-booking.contract';
import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';
import type { DispatchStatus } from '@/modules/assessments/domain/assessment.types';
import { AdvancePaymentModal } from '@/components/portal/AdvancePaymentModal';
import { ApplyAsPatientDialog } from '@/components/portal/ApplyAsPatientDialog';
import { PrimaryGoalSelectorField } from '@/components/forms';

export type PublicBookingSuccessState = PublicBookingSuccess & {
  patientId?: string;
  patientPhone?: string;
  assessmentUrl?: string;
  assessmentDispatchStatus?: DispatchStatus;
  fee?: number;
};

export interface PortalBookingViewProps {
  defaults: ClinicDefaults;
  sessionUser?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    patientId?: string;
    patient_id?: string;
    kind?: string | null;
  } | null;
  isCustomer?: boolean;
  customerId?: string;
  patientProfile?: {
    patientId: string;
    patientName: string;
    phone?: string;
    email?: string;
    sex?: 'Female' | 'Male';
  } | null;
  initialParams?: {
    doctor?: string;
    service?: string;
    date?: string;
  };
  portalTemplates?: SerializedPortalTemplatesMap;
  locale?: string;
}

export function PortalBookingView({
  defaults,
  sessionUser,
  isCustomer,
  customerId,
  patientProfile,
  initialParams,
  portalTemplates,
  locale: propLocale,
}: PortalBookingViewProps) {
  const { locale: contextLocale } = useLocale();
  const currentLang = propLocale || contextLocale || 'ar';
  const isAr = isArabicLocale(currentLang);
  const copy = isAr ? APPOINTMENTS_COPY.ar.publicBooking : APPOINTMENTS_COPY.en.publicBooking;

  // Active practitioners
  const activeDoctors = defaults.activePractitioners.filter((p) => p.active);

  // Stepper state: 1: Doctor, 2: Service, 3: Date & Slot, 4: Patient Details
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(() => {
    if (initialParams?.doctor && initialParams?.service) {
      return 3;
    }
    if (initialParams?.doctor) {
      return 2;
    }
    return 1;
  });

  const [isSubmitting, startSubmitTransition] = useTransition();
  const [isApplyDialogOpen, setIsApplyDialogOpen] = useState(false);
  const [activatedPatientId, setActivatedPatientId] = useState<string | null>(null);
  const resolvedPatientId =
    activatedPatientId ||
    patientProfile?.patientId ||
    sessionUser?.patient_id ||
    sessionUser?.patientId ||
    '';
  const isCustomerUser = Boolean(
    !resolvedPatientId && (sessionUser ? sessionUser.kind !== 'staff' : isCustomer)
  );

  // Selection states
  const [practitionerId, setPractitionerId] = useState<string>(() => {
    if (initialParams?.doctor && activeDoctors.some((d) => d.id === initialParams.doctor)) {
      return initialParams.doctor;
    }
    return activeDoctors[0]?.id || 'dr-mahmoud-mostafa';
  });

  const [services, setServices] = useState<PublicCatalogServiceItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(() => {
    return initialParams?.service || null;
  });

  // Services filtering & categorization
  const [activeCategory, setActiveCategory] = useState<'all' | 'consultation' | 'follow_up' | 'package'>('all');
  const [serviceSearchQuery, setServiceSearchQuery] = useState('');

  const [selectedDate, setSelectedDate] = useState(() => {
    if (initialParams?.date && /^\d{4}-\d{2}-\d{2}$/.test(initialParams.date)) {
      return initialParams.date;
    }
    return getClinicToday();
  });

  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [selectedSlotMeta, setSelectedSlotMeta] = useState<Slot | null>(null);
  const selectedSlotMetaRef = useRef<Slot | null>(null);

  // Patient Intake States (Self vs Other Person)
  const [isBookingForOther, setIsBookingForOther] = useState(false);

  // Registered Profile Values
  const registeredName = patientProfile?.patientName || sessionUser?.name || '';
  const registeredPhone = patientProfile?.phone || '';
  const registeredEmail = patientProfile?.email || sessionUser?.email || '';
  const registeredSex = patientProfile?.sex || 'Female';

  // Centralized Form Management (react-hook-form + zodResolver)
  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm<PublicBookingFormData>({
    resolver: zodResolver(PublicBookingInputSchema),
    mode: 'onTouched',
    defaultValues: {
      patientName: registeredName,
      phone: registeredPhone,
      email: registeredEmail,
      sex: registeredSex,
      practitionerId,
      catalogItemId: selectedServiceId || '',
      appointmentDate: selectedDate,
      slotStartTime: selectedSlot || '',
      notes: '',
    },
  });

  const formPhone = useWatch({ control, name: 'phone' }) || '';
  const formSex = useWatch({ control, name: 'sex' }) || 'Female';
  const formPrimaryGoal = useWatch({ control, name: 'primaryGoal' });

  // Network & Validation States
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<PublicBookingSuccessState | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [hasSubmittedProof, setHasSubmittedProof] = useState(false);

  // Check if existing payment proof exists when successData is displayed
  useEffect(() => {
    if (successData?.appointmentId) {
      getAppointmentPaymentProofAction(successData.appointmentId)
        .then((res) => {
          if (res.success && res.proof) {
            setHasSubmittedProof(true);
          }
        })
        .catch(() => {});
    }
  }, [successData?.appointmentId]);

  // Synchronize wizard selections into form state
  useEffect(() => {
    setValue('practitionerId', practitionerId, { shouldValidate: false });
  }, [practitionerId, setValue]);

  useEffect(() => {
    setValue('catalogItemId', selectedServiceId || '', { shouldValidate: false });
  }, [selectedServiceId, setValue]);

  useEffect(() => {
    setValue('appointmentDate', selectedDate, { shouldValidate: false });
  }, [selectedDate, setValue]);

  useEffect(() => {
    setValue('slotStartTime', selectedSlot || '', { shouldValidate: false });
  }, [selectedSlot, setValue]);

  // Selected Entities
  const selectedDoctor = activeDoctors.find((d) => d.id === practitionerId) || activeDoctors[0];
  const selectedService = services.find((s) => s.id === selectedServiceId);

  // 1. Load services via HTTP GET Route Handler whenever practitioner or date changes (Rule 15)
  useEffect(() => {
    const controller = new AbortController();
    async function loadDoctorServices() {
      setServicesLoading(true);
      setError(null);
      try {
        const url = CATALOG_CONFIG.api.effectivePrices({
          date: selectedDate,
          practitionerId: practitionerId || undefined,
          channel: sessionUser ? 'patient_portal' : 'public',
          currency: 'EGP',
        });
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('Failed to load effective prices');
        const data = (await res.json()) as {
          success?: boolean;
          services?: EffectiveCatalogItem[];
        };
        if (controller.signal.aborted) return;
        const mapped: PublicCatalogServiceItem[] = (data.services || []).map((i) => ({
          id: i.id,
          item_code: i.item_code,
          item_name: i.item_name,
          item_group: i.item_group,
          description: i.description,
          service_type: i.service_type,
          duration_minutes: i.effective_duration_minutes,
          standard_rate_egp: i.effective_rate_egp,
          standard_rate_usd: i.effective_rate_usd,
          is_active: i.is_active,
          is_subscription_package:
            i.service_type === 'package_session' ||
            i.service_type === 'online_nutrition_program',
          has_rate_override: i.has_rate_override,
          has_duration_override: i.has_duration_override,
          base_rate_egp: i.base_rate_egp,
          base_duration_minutes: i.base_duration_minutes,
          original_rate_egp: i.original_rate_egp,
          promo_discount_amount_egp: i.promo_discount_amount_egp,
          applied_discount: i.applied_discount,
        }));
        setServices(mapped);
        setSelectedServiceId((prev) => {
          if (prev && mapped.some((s) => s.id === prev)) return prev;
          const first = mapped.find((s) => s.service_type === 'consultation') || mapped[0];
          return first ? first.id : null;
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('[PortalBookingView] Error loading services:', err);
        setServices([]);
        setSelectedServiceId(null);
      } finally {
        if (!controller.signal.aborted) {
          setServicesLoading(false);
        }
      }
    }
    void loadDoctorServices();
    return () => {
      controller.abort();
    };
  }, [practitionerId, selectedDate, sessionUser]);

  // Filtered services list based on category and search query
  const filteredServices = useMemo(() => {
    const isPackageItem = (item: PublicCatalogServiceItem) =>
      item.service_type === 'package_session' ||
      item.service_type === 'online_nutrition_program' ||
      Boolean(item.is_subscription_package);

    return services.filter((item) => {
      // Category filter
      if (activeCategory === 'consultation' && item.service_type !== 'consultation') {
        return false;
      }
      if (activeCategory === 'follow_up' && item.service_type !== 'follow_up') {
        return false;
      }
      if (activeCategory === 'package' && !isPackageItem(item)) {
        return false;
      }

      // Search query filter
      if (serviceSearchQuery.trim()) {
        const q = serviceSearchQuery.toLowerCase().trim();
        const matchName = item.item_name.toLowerCase().includes(q);
        const matchDesc = item.description ? item.description.toLowerCase().includes(q) : false;
        return matchName || matchDesc;
      }
      return true;
    });
  }, [services, activeCategory, serviceSearchQuery]);

  // Counts for category badges
  const categoryCounts = useMemo(() => {
    const isPackage = (item: PublicCatalogServiceItem) =>
      item.service_type === 'package_session' ||
      item.service_type === 'online_nutrition_program' ||
      Boolean(item.is_subscription_package);

    return {
      all: services.length,
      consultation: services.filter((s) => s.service_type === 'consultation').length,
      follow_up: services.filter((s) => s.service_type === 'follow_up').length,
      package: services.filter(isPackage).length,
    };
  }, [services]);

  // Handle slot selection with optimistic lease acquisition (skip single-slot lease for sequential turns)
  const handleSlotMetaSelect = useCallback((slotMeta: Slot | null) => {
    selectedSlotMetaRef.current = slotMeta;
    setSelectedSlotMeta(slotMeta);
    setValue('periodIndex', slotMeta?.periodIndex, { shouldValidate: false });
  }, [setValue]);

  const handleSlotSelect = useCallback(
    (slotTime: string | null) => {
      setError(null);
      setSelectedSlot(slotTime);
      setValue('slotStartTime', slotTime || '', { shouldValidate: true });
      const activeMode = selectedSlotMetaRef.current?.bookingMode ?? 'time_slotted';
      if (
        slotTime &&
        activeMode !== 'sequential' &&
        formPhone.trim().length >= 10
      ) {
        const duration = selectedService?.duration_minutes ?? 30;
        acquirePublicSlotLeaseAction(
          practitionerId,
          selectedDate,
          slotTime,
          formPhone.trim(),
          duration,
          activeMode
        ).then((res) => {
          if (!res.success || !res.leased) {
            console.warn('[PortalBookingView] Slot lease notice');
          }
        });
      }
    },
    [
      practitionerId,
      selectedDate,
      formPhone,
      selectedService?.duration_minutes,
      setValue,
    ]
  );

  // Toggle Booking For Self vs Booking For Other Person
  const handleToggleBookingForOther = (forOther: boolean) => {
    setIsBookingForOther(forOther);
    if (forOther) {
      reset({
        patientName: '',
        phone: '',
        email: '',
        sex: 'Female',
        primaryGoal: undefined,
        practitionerId,
        catalogItemId: selectedServiceId || '',
        appointmentDate: selectedDate,
        slotStartTime: selectedSlot || '',
        notes: '',
      });
    } else {
      reset({
        patientName: registeredName,
        phone: registeredPhone,
        email: registeredEmail,
        sex: registeredSex,
        primaryGoal: undefined,
        practitionerId,
        catalogItemId: selectedServiceId || '',
        appointmentDate: selectedDate,
        slotStartTime: selectedSlot || '',
        notes: '',
      });
    }
  };

  // Form Submission
  const onValidSubmit = (data: PublicBookingFormData) => {
    setError(null);
    startSubmitTransition(async () => {
      const res = await publicBookAppointmentAction({
        patientName: data.patientName.trim(),
        phone: data.phone.trim(),
        email: data.email?.trim() || undefined,
        sex: data.sex,
        primaryGoal: data.primaryGoal,
        practitionerId: data.practitionerId,
        catalogItemId: data.catalogItemId,
        appointmentDate: data.appointmentDate,
        slotStartTime: data.slotStartTime,
        periodIndex: selectedSlotMeta?.periodIndex,
        notes: data.notes?.trim() || undefined,
      });

      if (res.success) {
        const chosenService = services.find((s) => s.id === data.catalogItemId);
        setSuccessData({
          ...res,
          fee: res.netFeeEgp ?? chosenService?.standard_rate_egp ?? 0,
        });
      } else {
        setError(res.error || 'حدث خطأ أثناء حجز الموعد. يرجى المحاولة مرة أخرى.');
      }
    });
  };

  const onInvalidSubmit = (fieldErrors: FieldErrors<PublicBookingFormData>) => {
    if (fieldErrors.practitionerId) {
      setError(copy.validation.doctorRequired);
    } else if (fieldErrors.catalogItemId) {
      setError(copy.validation.serviceRequired);
    } else if (fieldErrors.slotStartTime || fieldErrors.appointmentDate) {
      setError(copy.validation.slotRequired);
    } else if (fieldErrors.primaryGoal) {
      setError(fieldErrors.primaryGoal.message || 'يرجى اختيار الهدف الرئيسي من المتابعة');
    }
  };

  const handleBookAnother = () => {
    setSuccessData(null);
    setHasSubmittedProof(false);
    setIsPaymentModalOpen(false);
    setError(null);
    setSelectedSlot(null);
    reset({
      patientName: !sessionUser ? '' : registeredName,
      phone: !sessionUser ? '' : registeredPhone,
      email: !sessionUser ? '' : registeredEmail,
      sex: registeredSex,
      primaryGoal: undefined,
      practitionerId: activeDoctors[0]?.id || 'dr-mahmoud-mostafa',
      catalogItemId: '',
      appointmentDate: getClinicToday(),
      slotStartTime: '',
      notes: '',
    });
    setCurrentStep(1);
    setSelectedDate(getClinicToday());
  };

  const canProceedStep1 = Boolean(practitionerId);
  const canProceedStep2 = Boolean(selectedServiceId);
  const canProceedStep3 = Boolean(selectedSlot);

  // ═════════════════════════════════════════════════════════════════
  // 0. CUSTOMER GATE: CLINICAL PATIENT FILE ACTIVATION REQUIRED
  // ═════════════════════════════════════════════════════════════════
  if (isCustomerUser) {
    return (
      <div className="w-full max-w-3xl mx-auto py-12 px-4 sm:px-6" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-xl border border-amber-200/80 p-6 sm:p-10 text-center space-y-6">
          <div className="w-16 h-16 bg-amber-500/10 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
            <AlertCircle className="w-9 h-9" />
          </div>

          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold">
              <span>{isAr ? 'الملف الطبي غير مفعل بعد' : 'Medical File Not Activated'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              {isAr ? 'تفعيل الملف الطبي مطلوب لحجز المواعيد' : 'Medical File Activation Required to Book Appointments'}
            </h2>
            <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              {isAr
                ? 'حسابك مسجل حالياً كعميل في نيوتري شيفت. لحجز الاستشارات الطبية وجلسات التغذية العلاجية، يتطلب النظام فتح وتفعيل ملفك الطبي الإكلينيكي (مجاناً) لتسجيل بياناتك السريرية وتخصيص رقم ملف PAT- المعتمد لك.'
                : 'Your account is currently registered as a customer. To book clinical consultations, an active clinical medical file (PAT- ID) is required to ensure continuity of care and clinical records.'}
            </p>
          </div>

          {customerId && (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-mono">
              <span className="font-sans font-semibold">{isAr ? 'رقم حساب العميل:' : 'Customer ID:'}</span>
              <span className="font-bold text-amber-700">{customerId}</span>
            </div>
          )}

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              type="button"
              onClick={() => setIsApplyDialogOpen(true)}
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#1C3B2B] hover:bg-[#254F3A] text-white font-bold text-sm shadow-md transition"
              data-testid="customer-activate-patient-btn"
            >
              <UserCheck className="w-4 h-4 ml-2" />
              <span>{isAr ? 'فتح وتفعيل الملف الطبي الآن (مجاناً)' : 'Activate Medical File Now (Free)'}</span>
            </Button>
            <Link
              href="/"
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition text-center"
            >
              <span>{isAr ? 'العودة للرئيسية' : 'Back to Home'}</span>
            </Link>
          </div>

          <ApplyAsPatientDialog
            isOpen={isApplyDialogOpen}
            onClose={() => setIsApplyDialogOpen(false)}
            customerId={customerId || ''}
            defaultName={sessionUser?.name || ''}
            defaultEmail={sessionUser?.email || ''}
            onSuccess={(patientId) => {
              setActivatedPatientId(patientId);
            }}
          />
        </div>
      </div>
    );
  }

  // ═════════════════════════════════════════════════════════════════
  // 1. CONFIRMATION VOUCHER / SUCCESS VIEW
  // ═════════════════════════════════════════════════════════════════
  if (successData) {
    const clinicWhatsappNumber = resolveClinicWhatsapp(defaults.clinicProfile?.whatsapp);
    const clinicName = isAr
      ? defaults.clinicProfile?.nameAr || 'عيادات نوتري شفت'
      : defaults.clinicProfile?.nameEn || 'NutriShift Clinics';

    const activeLocale: 'ar' | 'en' = isAr ? 'ar' : 'en';
    const whatsappMessage =
      renderPortalInboundTemplate(portalTemplates, 'portal.booking_wa_confirm', activeLocale, {
        clinicName,
        patientName: successData.patientName,
        practitionerName: successData.practitionerName,
        serviceName: successData.serviceName,
        date: formatDateDDMMYYYY(successData.appointmentDate),
        time: successData.formattedTime12h,
        queueToken: successData.queueToken ? String(successData.queueToken) : '',
        appointmentId: successData.appointmentId,
      }) ?? '';

    const whatsappUrl = buildWhatsAppUrl(clinicWhatsappNumber, whatsappMessage) || '#';

    const fee = successData.fee ?? 0;
    const manualPayments = defaults.manualPaymentSettings;
    const activeChannels = (manualPayments?.enabled !== false && manualPayments?.channels)
      ? manualPayments.channels.filter((c) => c.active)
      : [];
    const canAdvancePay = fee > 0 && activeChannels.length > 0;

    const receiptWhatsappMessage =
      renderPortalInboundTemplate(portalTemplates, 'portal.booking_wa_receipt', activeLocale, {
        clinicName,
        appointmentId: successData.appointmentId,
        amount: fee > 0 ? String(fee) : '',
        currency: fee > 0 ? 'EGP' : '',
      }) ?? '';
    const receiptWhatsappUrl = buildWhatsAppUrl(clinicWhatsappNumber, receiptWhatsappMessage) || '#';

    return (
      <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6 flex flex-col items-center justify-center" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="w-full bg-white/95 backdrop-blur-md rounded-3xl shadow-xl border border-emerald-100 overflow-hidden text-center p-6 sm:p-10 space-y-8">
          {/* Header & Title with Inline Success Icon */}
          <div className="space-y-3">
            <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-200 text-xs px-3.5 py-1 font-semibold mx-auto">
              {copy.badge}
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-black text-[#1C3B2B] tracking-tight flex items-center justify-center gap-2.5 sm:gap-3 flex-wrap">
              <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8 text-emerald-600 shrink-0 inline-block" />
              <span>{copy.bookingSuccessTitle}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto leading-relaxed">
              {copy.bookingSuccessSubtitle}
            </p>
          </div>

          {/* Queue Sequence Token & Booking Code */}
          <div className="bg-gradient-to-br from-[#1C3B2B] via-emerald-800 to-teal-700 text-white rounded-3xl p-6 sm:p-8 shadow-lg space-y-2 border border-emerald-700/40 max-w-2xl mx-auto w-full">
            <div className="text-xs uppercase tracking-wider text-emerald-200 font-semibold">
              {copy.queueNumberLabel}
            </div>
            <div className="text-5xl sm:text-6xl font-black tracking-tight text-white font-mono">
              #{successData.queueToken}
            </div>
            <div className="text-xs text-emerald-100/90 font-mono pt-1">
              {copy.appointmentCodeLabel}: <span className="font-bold underline">{successData.appointmentId}</span>
            </div>
          </div>

          {/* Booking Summary Table */}
          <div className="rounded-2xl border border-slate-200/90 bg-[#F9F8F6] p-5 sm:p-6 text-xs space-y-3 text-right max-w-2xl mx-auto w-full">
            <div className="flex justify-between items-center py-2 border-b border-slate-200/70">
              <span className="text-slate-500 font-medium">{copy.fullName}:</span>
              <span className="font-bold text-[#1C3B2B] text-sm">{successData.patientName}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-slate-200/70">
              <span className="text-slate-500 font-medium">{copy.stepDoctor}:</span>
              <span className="font-bold text-[#1C3B2B] text-sm">{successData.practitionerName}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-slate-200/70">
              <span className="text-slate-500 font-medium">{copy.stepService}:</span>
              <span className="font-bold text-[#1C3B2B] text-sm">{successData.serviceName} ({successData.durationMinutes} د)</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-slate-200/70">
              <span className="text-slate-500 font-medium">{copy.stepSlot}:</span>
              <span className="font-mono font-bold text-emerald-800 text-sm">
                {formatDateDDMMYYYY(successData.appointmentDate)} ·{' '}
                {successData.bookingMode === 'sequential'
                  ? `${isAr ? 'الدور التسلسلي' : 'Sequential Turn'} #${successData.sequentialTurnNumber ?? successData.queueToken} (${isAr ? 'تقديري' : 'est.'} ${successData.formattedTime12h})`
                  : successData.formattedTime12h}
              </span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-slate-500 font-medium">{isAr ? 'حالة التأكيد:' : 'Confirmation Status:'}</span>
              <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 font-bold text-[11px] px-2.5 py-0.5">
                {isAr ? 'بانتظار تأكيد العيادة (Pending ⏳)' : 'Pending Clinic Confirmation ⏳'}
              </Badge>
            </div>
          </div>

          {/* Status Notice */}
          <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-200/90 text-amber-900 text-xs text-right flex items-start gap-3 max-w-2xl mx-auto w-full">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold block text-xs">{copy.statusNotice}</span>
              <span className="text-[11px] text-amber-800 mt-0.5 block">
                {copy.statusNoticeDesc}
              </span>
            </div>
          </div>

          {/* Payment Status or Fast-Track Advance Payment Banner */}
          {hasSubmittedProof ? (
            <div className="p-4 sm:p-5 rounded-2xl bg-teal-50 border border-teal-200 text-teal-950 text-xs text-right space-y-3 max-w-2xl mx-auto w-full animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
                  <span className="font-bold text-xs text-teal-900">{copy.paymentUnderReviewBadge}</span>
                </div>
                <Badge variant="outline" className="bg-teal-100 text-teal-800 border-teal-300 font-bold text-[10px]">
                  {isAr ? 'تم استلام الإثبات' : 'Proof Logged'}
                </Badge>
              </div>
              <p className="text-[11px] text-teal-800 leading-relaxed">
                {copy.paymentUnderReviewDesc}
              </p>
              <a
                href={receiptWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold text-xs bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition-all"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{copy.whatsappReceiptBtn}</span>
              </a>
            </div>
          ) : canAdvancePay ? (
            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-emerald-950 text-xs text-right space-y-3 max-w-2xl mx-auto w-full animate-in fade-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CreditCard className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-xs block text-emerald-950">{copy.advancePaymentTitle}</span>
                    <span className="text-[11px] text-emerald-800 mt-0.5 block leading-relaxed">{copy.advancePaymentDesc}</span>
                  </div>
                </div>
                <Badge variant="outline" className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-[10px] shrink-0">
                  {copy.advancePaymentBadge}
                </Badge>
              </div>
              <Button
                type="button"
                onClick={() => setIsPaymentModalOpen(true)}
                className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-xs shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
              >
                <CreditCard className="w-4 h-4" />
                <span>{copy.advancePaymentBtn} ({copy.feeCurrency(fee)})</span>
              </Button>
            </div>
          ) : null}

          {/* Immediate Assessment Action */}
          <div className="max-w-2xl mx-auto w-full">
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
          </div>

          {/* Action CTAs */}
          <div className="space-y-3 pt-2 max-w-2xl mx-auto w-full">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl font-bold text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-all active:scale-[0.99]"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{copy.whatsappInquireBtn}</span>
            </a>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={handleBookAnother}
                className="w-full py-2.5 text-xs font-semibold rounded-2xl border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="w-3.5 h-3.5 ml-1.5" />
                <span>{copy.bookAnother}</span>
              </Button>

              <Link
                href="/"
                className="w-full inline-flex items-center justify-center py-2.5 text-xs font-semibold rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors"
              >
                <span>{copy.backToPortal}</span>
                <ArrowRight className="w-3.5 h-3.5 mr-1.5 rtl:rotate-180" />
              </Link>
            </div>
          </div>

          {canAdvancePay && (
            <AdvancePaymentModal
              isOpen={isPaymentModalOpen}
              onClose={() => setIsPaymentModalOpen(false)}
              appointmentId={successData.appointmentId}
              patientPhone={successData.patientPhone}
              fee={fee}
              channels={activeChannels}
              locale={isAr ? 'ar' : 'en'}
              onSuccess={() => {
                setHasSubmittedProof(true);
                setIsPaymentModalOpen(false);
              }}
            />
          )}
        </div>
      </div>
    );
  }

  // ═════════════════════════════════════════════════════════════════
  // 2. MAIN 4-STEP BOOKING WIZARD
  // ═════════════════════════════════════════════════════════════════
  return (
    <div className="w-full max-w-[1360px] mx-auto py-3 sm:py-6 px-3 sm:px-6" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Portal Header & Breadcrumbs */}
      <div className="mb-6 sm:mb-8 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pb-2 border-b border-slate-200/80">
          <div className="flex items-center gap-1.5 font-medium">
            <Link href="/" className="hover:text-[#1C3B2B] transition">الرئيسية</Link>
            <span>/</span>
            <Link href="/dashboard" className="hover:text-[#1C3B2B] transition">بوابة المشتركين</Link>
            <span>/</span>
            <span className="font-bold text-[#1C3B2B]">حجز استشارة طبية أونلاين</span>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-[#1C3B2B]/5 border border-[#C59B48]/40 px-3.5 py-1 rounded-full text-xs font-bold text-[#1C3B2B] shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-[#C59B48]" />
            <span>{copy.heroBadge}</span>
          </div>
        </div>

        <div className="pt-2">
          <h1 className="text-2xl sm:text-3xl font-black text-[#1C3B2B] tracking-tight">
            {copy.heroTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            {copy.heroSubtitle}
          </p>
        </div>
      </div>

      {/* 12-Column Responsive Portal Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Wizard Area (8 cols on lg) */}
        <div className="lg:col-span-8 flex flex-col gap-6 sm:gap-7">
          {/* Wizard Progress Stepper (Crisp & High Contrast) */}
          <div className="grid grid-cols-4 gap-2 sm:gap-3 select-none">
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
                    'p-3 sm:p-4 rounded-2xl border text-xs font-bold transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer relative',
                    isActive
                      ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] ring-2 ring-[#C59B48]/50 shadow-md scale-[1.02]'
                      : isDone
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100/70 shadow-2xs'
                      : 'bg-white text-slate-800 border-slate-300 hover:border-slate-400 hover:bg-slate-50 shadow-2xs'
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'w-6 h-6 rounded-full text-xs flex items-center justify-center font-black',
                        isActive
                          ? 'bg-[#C59B48] text-[#1C3B2B]'
                          : isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 border border-slate-300'
                      )}
                    >
                      {isDone ? '✓' : item.step}
                    </span>
                    <item.icon className={cn('w-4 h-4', isActive ? 'text-[#C59B48]' : isDone ? 'text-emerald-700' : 'text-slate-600')} />
                  </div>
                  <span className={cn('text-xs sm:text-sm font-bold truncate max-w-[120px]', isActive ? 'text-white' : isDone ? 'text-emerald-950' : 'text-slate-900')}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Error Alert Banner */}
          {error && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-3 animate-in fade-in">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {/* Main Step Container */}
          <Card className="rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden bg-white">
            <CardContent className="p-6 sm:p-9">
              {/* ───────────────────────────────────────────────────────── */}
              {/* STEP 1: DOCTOR SELECTION                                 */}
              {/* ───────────────────────────────────────────────────────── */}
              {currentStep === 1 && (
                <div className="space-y-6 animate-in fade-in-50 duration-200">
                  <div className="space-y-1">
                    <h3 className="text-lg sm:text-xl font-black text-[#1C3B2B]">
                      {copy.doctorSelectTitle}
                    </h3>
                    <p className="text-xs text-slate-500">{copy.doctorSelectDesc}</p>
                  </div>

                  {activeDoctors.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl">
                      {copy.noAvailableDoctors}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {activeDoctors.map((doc) => {
                        const isSelected = doc.id === practitionerId;
                        const isDrMahmoud = doc.id.includes('mahmoud');
                        return (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => setPractitionerId(doc.id)}
                            className={cn(
                              'p-5 sm:p-6 rounded-3xl border text-right transition-all flex items-start gap-4 cursor-pointer relative',
                              isSelected
                                ? 'bg-emerald-50/90 border-[#1C3B2B] ring-2 ring-[#1C3B2B]/20 text-[#1C3B2B] shadow-md scale-[1.01]'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50/70 shadow-xs'
                            )}
                          >
                            <div
                              className={cn(
                                'w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-base shrink-0 shadow-xs border',
                                isSelected
                                  ? 'bg-[#1C3B2B] text-[#C59B48] border-[#1C3B2B]'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-100'
                              )}
                            >
                              <Stethoscope className="w-7 h-7" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between">
                                <span className="text-base font-black text-[#1C3B2B] leading-snug">
                                  {doc.name}
                                </span>
                                {isSelected && (
                                  <span className="text-[11px] font-bold bg-[#1C3B2B] text-[#C59B48] px-2 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                                    <span>✓</span>
                                    <span>تم الاختيار</span>
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-600 mt-1 font-medium leading-relaxed">
                                {doc.specialty}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                                  {isDrMahmoud ? 'استشاري التغذية العلاجية' : 'أخصائي التغذية العلاجية'}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100/70 text-emerald-800">
                                  عيادة أونلاين / بالعيادة
                                </span>
                              </div>
                              <div className="text-[11px] text-emerald-800 font-bold mt-2.5 flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                                <span>متاح للحجز الإلكتروني المباشر</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-5 flex justify-end border-t border-slate-100">
                    <Button
                      type="button"
                      onClick={() => setCurrentStep(2)}
                      disabled={!canProceedStep1}
                      className="px-8 h-12 text-sm font-bold rounded-2xl gap-2 bg-[#1C3B2B] hover:bg-[#1C3B2B]/90 text-white shadow-md cursor-pointer transition active:scale-[0.99]"
                    >
                      <span>{copy.stepNextService}</span>
                      <ChevronLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                    </Button>
                  </div>
                </div>
              )}

          {/* ───────────────────────────────────────────────────────── */}
          {/* STEP 2: SERVICE SELECTION & CATEGORY FILTERING           */}
          {/* ───────────────────────────────────────────────────────── */}
          {currentStep === 2 && (
            <div className="space-y-6 animate-in fade-in-50 duration-200">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg sm:text-xl font-black text-[#1C3B2B]">
                    {copy.serviceSelectTitle}
                  </h3>
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-900 border-emerald-200 text-xs px-2.5 py-0.5 font-bold">
                    الطبيب: {selectedDoctor?.name}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500">{copy.serviceSelectDesc}</p>
              </div>

              {/* Category Filter Tabs & Search Bar */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'all', label: 'الكل', count: categoryCounts.all, icon: Filter },
                    { id: 'consultation', label: 'كشوفات واستشارات', count: categoryCounts.consultation, icon: Stethoscope },
                    { id: 'follow_up', label: 'متابعات دورية', count: categoryCounts.follow_up, icon: RefreshCw },
                    { id: 'package', label: 'باقات علاجية', count: categoryCounts.package, icon: Package },
                  ].map((cat) => {
                    const isCatActive = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id as 'all' | 'consultation' | 'follow_up' | 'package')}
                        className={cn(
                          'px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border',
                          isCatActive
                            ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        )}
                      >
                        <cat.icon className="w-3.5 h-3.5" />
                        <span>{cat.label}</span>
                        <span
                          className={cn(
                            'text-[10px] px-1.5 py-0.2 rounded-full',
                            isCatActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                          )}
                        >
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    type="text"
                    value={serviceSearchQuery}
                    onChange={(e) => setServiceSearchQuery(e.target.value)}
                    placeholder="بحث في الكشوفات والباقات والاستشارات..."
                    className="pr-10 h-10 rounded-xl border-slate-200 text-xs bg-slate-50/50"
                  />
                </div>
              </div>

              {servicesLoading ? (
                <div className="h-44 flex flex-col items-center justify-center text-xs text-slate-500 gap-2.5">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1C3B2B]" />
                  <span>{copy.loadingServices}</span>
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl space-y-2">
                  <p className="font-bold text-slate-700">لا توجد خدمات مطابقة للتصنيف أو البحث الحالي.</p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setActiveCategory('all');
                      setServiceSearchQuery('');
                    }}
                    className="text-xs h-8"
                  >
                    عرض جميع الخدمات
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[360px] overflow-y-auto p-1">
                  {filteredServices.map((item) => {
                    const isSelected = item.id === selectedServiceId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedServiceId(item.id)}
                        className={cn(
                          'p-5 rounded-2xl border text-right transition-all flex flex-col justify-between gap-3 cursor-pointer relative',
                          isSelected
                            ? 'bg-emerald-50/90 border-[#1C3B2B] ring-2 ring-[#1C3B2B]/20 text-[#1C3B2B] shadow-sm'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50/60'
                        )}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-bold text-[#1C3B2B] leading-snug">
                              {item.item_name}
                            </span>
                            {isSelected ? (
                              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                                ✓
                              </span>
                            ) : null}
                          </div>

                          {item.description && (
                            <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                        </div>

                        {/* Badges & Meta */}
                        <div className="pt-2 border-t border-slate-100">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[11px] text-slate-600 font-mono flex items-center gap-1.5 font-bold">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>{item.duration_minutes} دقيقة</span>
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap justify-end">
                              {item.original_rate_egp !== undefined &&
                              item.original_rate_egp > item.standard_rate_egp && (
                                <span className="font-mono text-xs line-through text-slate-400">
                                  {item.original_rate_egp} EGP
                                </span>
                              )}
                              <span className="font-mono font-black text-emerald-800 text-base">
                                {item.standard_rate_egp} EGP
                              </span>
                            </div>
                          </div>
                          {item.applied_discount && (
                            <div className="mt-1.5 flex items-center justify-end gap-1.5">
                              <span className="text-[10px] font-bold text-[#1C3B2B] bg-amber-100 border border-[#C59B48]/40 rounded-full px-2 py-0.5">
                                {item.applied_discount.kind === 'percent'
                                  ? getCatalogDiscountsCopy(currentLang).badges.percentOff(
                                      item.applied_discount.value
                                    )
                                  : getCatalogDiscountsCopy(currentLang).badges.fixedOff(
                                      item.applied_discount.value,
                                      'EGP'
                                    )}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {getCatalogDiscountsCopy(currentLang).badges.untilDate(
                                  formatDateDDMMYYYY(item.applied_discount.valid_upto)
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="pt-4 flex items-center justify-between border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(1)}
                  className="px-5 h-11 text-xs font-semibold rounded-2xl text-slate-700 border-slate-200"
                >
                  <ChevronRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180 ml-1.5" />
                  <span>{copy.stepBack}</span>
                </Button>

                <Button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  disabled={!canProceedStep2}
                  className="px-6 h-11 text-xs font-bold rounded-2xl gap-2 bg-[#1C3B2B] hover:bg-[#1C3B2B]/90 text-white shadow-sm"
                >
                  <span>{copy.stepNextSlot}</span>
                  <ChevronLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                </Button>
              </div>
            </div>
          )}

          {/* ───────────────────────────────────────────────────────── */}
          {/* STEP 3: SLOT PICKER (REAL-TIME RECEPTION PARITY)         */}
          {/* ───────────────────────────────────────────────────────── */}
          {currentStep === 3 && (
            <div className="space-y-6 animate-in fade-in-50 duration-200">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg sm:text-xl font-black text-[#1C3B2B]">
                    {copy.slotSelectTitle}
                  </h3>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-emerald-50 text-emerald-900 border-emerald-200 text-xs font-bold">
                      {selectedDoctor?.name}
                    </Badge>
                    <Badge variant="outline" className="bg-slate-100 text-slate-800 text-xs font-bold">
                      {selectedService?.duration_minutes} دقيقة
                    </Badge>
                  </div>
                </div>
                <p className="text-xs text-slate-500">{copy.slotSelectDesc}</p>
              </div>

              {/* Reception Slot Grid Container */}
              <div className="p-4 sm:p-6 rounded-3xl border border-slate-200/90 bg-[#F9F8F6]">
                <ReceptionSlotGrid
                  practitionerId={practitionerId}
                  durationMinutes={selectedService?.duration_minutes ?? 30}
                  selectedDate={selectedDate}
                  onDateChange={setSelectedDate}
                  selectedSlot={selectedSlot}
                  onSlotSelect={handleSlotSelect}
                  onSlotMetaSelect={handleSlotMetaSelect}
                  isPublic={true}
                  fetchSlotsAction={getPublicAvailableSlotsAction}
                />
              </div>

              <div className="pt-4 flex items-center justify-between border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(2)}
                  className="px-5 h-11 text-xs font-semibold rounded-2xl text-slate-700 border-slate-200"
                >
                  <ChevronRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180 ml-1.5" />
                  <span>{copy.stepBack}</span>
                </Button>

                <Button
                  type="button"
                  onClick={() => setCurrentStep(4)}
                  disabled={!canProceedStep3}
                  className="px-6 h-11 text-xs font-bold rounded-2xl gap-2 bg-[#1C3B2B] hover:bg-[#1C3B2B]/90 text-white shadow-sm"
                >
                  <span>{copy.stepNextDetails}</span>
                  <ChevronLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                </Button>
              </div>
            </div>
          )}

          {/* ───────────────────────────────────────────────────────── */}
          {/* STEP 4: PATIENT DETAILS & CONFIRMATION                   */}
          {/* ───────────────────────────────────────────────────────── */}
          {currentStep === 4 && (
            <form onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)} className="flex flex-col gap-7 animate-in fade-in-50 duration-200">
              <div className="flex flex-col gap-1.5 pb-1">
                <h3 className="text-lg sm:text-xl font-black text-[#1C3B2B]">
                  {copy.detailsSelectTitle}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">{copy.detailsSelectDesc}</p>
              </div>

              {/* Booking Summary Pill */}
              <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/90 border border-emerald-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-[10px]">الطبيب والخدمة:</span>
                  <span className="font-bold text-[#1C3B2B] text-sm">
                    {selectedDoctor?.name} · {selectedService?.item_name}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الموعد المختار:</span>
                  <span className="font-bold font-mono text-emerald-900 text-sm">
                    {formatDateDDMMYYYY(selectedDate)} ·{' '}
                    {selectedSlotMeta?.bookingMode === 'sequential'
                      ? `${APPOINTMENTS_COPY[isAr ? 'ar' : 'en'].slots.sequential.turnShort(selectedSlotMeta.sequentialTurnNumber ?? 1)} (${selectedSlot ? formatTime12h(selectedSlot, { locale: currentLang }) : ''})`
                      : selectedSlot}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الرسوم المقررة:</span>
                  <div className="flex items-center gap-1.5">
                    {selectedService?.original_rate_egp !== undefined &&
                    selectedService.original_rate_egp > selectedService.standard_rate_egp && (
                      <span className="font-mono text-xs line-through text-slate-400">
                        {selectedService.original_rate_egp} EGP
                      </span>
                    )}
                    <span className="font-black font-mono text-emerald-800 text-sm">
                      {selectedService?.standard_rate_egp} EGP
                    </span>
                  </div>
                </div>
              </div>

              {/* PROMINENT BOOKING FOR SELF VS BOOKING FOR OTHER PERSON SELECTOR */}
              {sessionUser && (
                <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-emerald-50/90 via-slate-50 to-teal-50/90 border border-emerald-200/90 shadow-xs flex flex-col gap-4">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-5 h-5 text-emerald-700" />
                      <span className="font-black text-sm text-[#1C3B2B]">
                        {copy.prefillBadge} ({sessionUser.name || 'حساب المشترك'})
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {isBookingForOther
                        ? 'أنت الآن تقوم بإدخال بيانات مريض جديد لحجز موعده بشكل منفصل.'
                        : 'تم استدعاء بياناتك المسجلة تلقائياً ومطابقتها مع ملفك الطبي لضمان سرعة الحجز.'}
                    </p>
                  </div>

                  {/* High Visibility Segmented Selection Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleToggleBookingForOther(false)}
                      className={cn(
                        'p-4 rounded-2xl border text-right transition-all flex items-center gap-3 cursor-pointer',
                        !isBookingForOther
                          ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-md ring-2 ring-[#C59B48]/40'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      )}
                    >
                      <User className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-bold text-xs sm:text-sm">الحجز لنفسي (بياناتي المسجلة)</div>
                        <div className="text-[10px] opacity-80 mt-0.5">تثبيت بيانات حسابك وملفك الطبي</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleBookingForOther(true)}
                      className={cn(
                        'p-4 rounded-2xl border text-right transition-all flex items-center gap-3 cursor-pointer',
                        isBookingForOther
                          ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-md ring-2 ring-[#C59B48]/40'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      )}
                    >
                      <Users className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-bold text-xs sm:text-sm">الحجز لشخص آخر (تعديل البيانات)</div>
                        <div className="text-[10px] opacity-80 mt-0.5">إدخال اسم ورقم هاتف مريض بديل</div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Form Fields */}
              <div className="flex flex-col gap-6 pt-2">
                {/* Full Name */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between pb-1">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer">
                      <span>{copy.fullName}</span>
                      <span className="text-red-500">*</span>
                      {!isBookingForOther && registeredName && (
                        <span className="text-[10px] text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-full flex items-center gap-1 font-semibold">
                          <Lock className="w-3 h-3 text-slate-500" />
                          <span>مسجل ومثبت</span>
                        </span>
                      )}
                    </label>
                  </div>
                  <Input
                    type="text"
                    readOnly={!isBookingForOther && Boolean(registeredName)}
                    {...register('patientName')}
                    placeholder={copy.fullNamePlaceholder}
                    className={cn(
                      'h-12 rounded-2xl text-xs font-medium',
                      errors.patientName ? 'border-red-400 focus-visible:ring-red-400' : 'border-slate-200',
                      !isBookingForOther && registeredName
                        ? 'bg-slate-100 text-slate-800 cursor-not-allowed border-slate-300 font-bold'
                        : 'text-slate-900'
                    )}
                  />
                  {errors.patientName && (
                    <p className="text-[11px] text-red-600 font-medium mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.patientName.message}</span>
                    </p>
                  )}
                </div>

                {/* Phone & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between pb-1">
                      <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer">
                        <span>{copy.phone}</span>
                        <span className="text-red-500">*</span>
                        {!isBookingForOther && registeredPhone && (
                          <span className="text-[10px] text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-full flex items-center gap-1 font-semibold">
                            <Lock className="w-3 h-3 text-slate-500" />
                            <span>مسجل ومثبت</span>
                          </span>
                        )}
                      </label>
                    </div>
                    <Input
                      type="tel"
                      dir="ltr"
                      readOnly={!isBookingForOther && Boolean(registeredPhone)}
                      {...register('phone')}
                      placeholder={copy.phonePlaceholder}
                      className={cn(
                        'h-12 rounded-2xl text-xs font-mono text-left font-medium',
                        errors.phone ? 'border-red-400 focus-visible:ring-red-400' : 'border-slate-200',
                        !isBookingForOther && registeredPhone
                          ? 'bg-slate-100 text-slate-800 cursor-not-allowed border-slate-300 font-bold'
                          : 'text-slate-900'
                      )}
                    />
                    {errors.phone && (
                      <p className="text-[11px] text-red-600 font-medium mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errors.phone.message}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between pb-1">
                      <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer">
                        <span>{copy.email}</span>
                        {!isBookingForOther && registeredEmail && (
                          <span className="text-[10px] text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-full flex items-center gap-1 font-semibold">
                            <Lock className="w-3 h-3 text-slate-500" />
                            <span>مسجل ومثبت</span>
                          </span>
                        )}
                      </label>
                    </div>
                    <Input
                      type="email"
                      dir="ltr"
                      readOnly={!isBookingForOther && Boolean(registeredEmail)}
                      {...register('email')}
                      placeholder={copy.emailPlaceholder}
                      className={cn(
                        'h-12 rounded-2xl text-xs font-mono text-left font-medium',
                        errors.email ? 'border-red-400 focus-visible:ring-red-400' : 'border-slate-200',
                        !isBookingForOther && registeredEmail
                          ? 'bg-slate-100 text-slate-800 cursor-not-allowed border-slate-300 font-bold'
                          : 'text-slate-900'
                      )}
                    />
                    {errors.email && (
                      <p className="text-[11px] text-red-600 font-medium mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errors.email.message}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Gender Toggle */}
                <div className="flex flex-col gap-2.5">
                  <label className="text-xs font-bold text-slate-800 block pb-1">{copy.gender}</label>
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => setValue('sex', 'Female', { shouldValidate: true })}
                      className={cn(
                        'py-3.5 px-4 rounded-2xl border text-xs font-bold transition-all cursor-pointer',
                        formSex === 'Female'
                          ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-xs'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      {copy.female}
                    </button>
                    <button
                      type="button"
                      onClick={() => setValue('sex', 'Male', { shouldValidate: true })}
                      className={cn(
                        'py-3.5 px-4 rounded-2xl border text-xs font-bold transition-all cursor-pointer',
                        formSex === 'Male'
                          ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-xs'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      {copy.male}
                    </button>
                  </div>
                </div>

                {/* Primary Nutrition Goal */}
                <div className="pt-1">
                  <PrimaryGoalSelectorField
                    id="public-booking-primary-goal"
                    value={formPrimaryGoal ?? null}
                    onChange={(val) =>
                      setValue('primaryGoal', val as NonNullable<PublicBookingFormData['primaryGoal']>, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                    error={errors.primaryGoal?.message}
                    required={true}
                    locale={isAr ? 'ar' : 'en'}
                  />
                </div>

                {/* Notes */}
                <div className="flex flex-col gap-2.5">
                  <label className="text-xs font-bold text-slate-800 block pb-1">{copy.notes}</label>
                  <textarea
                    rows={3}
                    {...register('notes')}
                    placeholder={copy.notesPlaceholder}
                    className={cn(
                      'w-full rounded-2xl border p-3.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 leading-relaxed',
                      errors.notes ? 'border-red-400' : 'border-slate-200'
                    )}
                  />
                  {errors.notes && (
                    <p className="text-[11px] text-red-600 font-medium mt-1">
                      {errors.notes.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-6 sm:pt-8 flex items-center justify-between border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(3)}
                  disabled={isSubmitting}
                  className="px-5 h-12 text-xs font-semibold rounded-2xl text-slate-700 border-slate-200"
                >
                  <ChevronRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180 ml-1.5" />
                  <span>{copy.stepBack}</span>
                </Button>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-8 h-12 text-xs font-bold rounded-2xl gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md active:scale-[0.99] cursor-pointer"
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

    {/* ───────────────────────────────────────────────────────────── */}
    {/* SIDEBAR: LIVE BOOKING SUMMARY & CLINIC ASSISTANCE (Sticky)   */}
    {/* ───────────────────────────────────────────────────────────── */}
    <aside className="lg:col-span-4 flex flex-col gap-6 lg:sticky lg:top-24 select-none">
      {/* Card 1: Live Booking Summary */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-md p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center font-bold">
              📋
            </span>
            <h4 className="font-black text-sm text-[#1C3B2B]">ملخص الحجز المباشر</h4>
          </div>
          <span className="text-[10px] bg-emerald-50 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
            <span>مباشر</span>
          </span>
        </div>

        {/* Doctor Info */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-slate-400 block">الطبيب المعالج:</span>
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F9F8F6] border border-slate-200/70">
            <div className="w-10 h-10 rounded-xl bg-[#1C3B2B] text-[#C59B48] flex items-center justify-center font-bold text-sm shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-black text-xs text-[#1C3B2B] truncate">{selectedDoctor?.name}</div>
              <div className="text-[10px] text-slate-500 truncate">{selectedDoctor?.specialty}</div>
            </div>
          </div>
        </div>

        {/* Service Info */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-slate-400 block">نوع الاستشارة / الخدمة:</span>
          {selectedService ? (
            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-xs text-[#1C3B2B]">{selectedService.item_name}</span>
                <span className="font-mono font-black text-emerald-800 text-xs shrink-0">
                  {selectedService.standard_rate_egp} EGP
                </span>
              </div>
              <div className="flex items-center gap-3 text-[10px] text-slate-500 font-medium">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-emerald-700" />
                  <span>{selectedService.duration_minutes} دقيقة</span>
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-[11px] text-slate-600 flex items-center gap-2">
              <Tag className="w-4 h-4 text-slate-600" />
              <span>اختر نوع الكشف في الخطوة التالية</span>
            </div>
          )}
        </div>

        {/* Date & Time Slot */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-slate-400 block">موعد الكشف المختار:</span>
          {selectedSlot ? (
            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-900">
                <Calendar className="w-4 h-4 text-emerald-700" />
                <span>{formatDateDDMMYYYY(selectedDate)}</span>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-white border border-emerald-300 font-mono font-black text-emerald-800 text-xs shadow-2xs">
                {selectedSlot}
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-[11px] text-slate-600 flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-600" />
              <span>يتم تحديد الموعد بالخطوة 3 من الجدول</span>
            </div>
          )}
        </div>

        {/* Total Fee Estimate */}
        <div className="pt-3 border-t border-slate-100 flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">إجمالي الرسوم المقررة:</span>
            <div className="flex items-center gap-1.5">
              {selectedService?.original_rate_egp !== undefined &&
              selectedService.original_rate_egp > selectedService.standard_rate_egp && (
                <span className="font-mono text-xs line-through text-slate-400">
                  {selectedService.original_rate_egp} EGP
                </span>
              )}
              <span className="font-mono font-black text-lg text-emerald-800">
                {selectedService ? `${selectedService.standard_rate_egp} EGP` : '--'}
              </span>
            </div>
          </div>
          <p className="text-[10px] text-slate-600 leading-tight">
            الدفع يتم عند الحضور بالعيادة أو تأكيد الاستشارة مع فريق الاستقبال.
          </p>
        </div>
      </div>

      {/* Card 2: Registered Patient Profile (if logged in) */}
      {sessionUser && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-md p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h5 className="font-black text-xs text-[#1C3B2B]">حساب المشترك المعتمد</h5>
              <span className="text-[10px] text-slate-600">ملف طبي نشط</span>
            </div>
          </div>
          <div className="text-xs flex flex-col gap-1.5 p-3 rounded-2xl bg-[#F9F8F6] border border-slate-200/70">
            <div className="flex justify-between">
              <span className="text-slate-600">الاسم:</span>
              <span className="font-bold text-[#1C3B2B]">{patientProfile?.patientName || sessionUser.name}</span>
            </div>
            {(patientProfile?.phone || formPhone) && (
              <div className="flex justify-between">
                <span className="text-slate-600">الهاتف:</span>
                <span className="font-mono font-bold text-[#1C3B2B]">{patientProfile?.phone || formPhone}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Card 3: Clinic Guarantees */}
      <div className="bg-gradient-to-br from-emerald-50/60 to-slate-50 rounded-3xl border border-emerald-200/70 p-5 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-xs font-black text-[#1C3B2B]">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <span>ضمانات عيادات نيوترى شيفت</span>
        </div>
        <ul className="text-[11px] text-slate-600 flex flex-col gap-2 leading-relaxed">
          <li className="flex items-start gap-2">
            <span className="text-emerald-700 font-bold shrink-0">✓</span>
            <span>استشارة طبية متخصصة ومسجلة في ملفك الطبي الإلكتروني.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-700 font-bold shrink-0">✓</span>
            <span>نظام مواعيد دقيق بدون فترات انتظار طويلة بالعيادة.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-700 font-bold shrink-0">✓</span>
            <span>إمكانية تعديل أو إلغاء الموعد بالتنسيق مع الاستقبال.</span>
          </li>
        </ul>
      </div>

      {/* Card 4: Quick Reception Support */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-md p-5 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h5 className="font-black text-xs text-[#1C3B2B] flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4 text-emerald-700" />
            <span>{isAr ? 'تحتاج مساعدة في حجز موعدك؟' : 'Need help booking your appointment?'}</span>
          </h5>
          <p className="text-[10px] text-slate-600">
            {isAr
              ? 'فريق الاستقبال متواجد للإجابة عن أي استفسار ومساعدتك في اختيار الموعد المناسب.'
              : 'Our reception team is available to assist you with inquiries and finding the right appointment.'}
          </p>
        </div>
        <a
          href={
            buildWhatsAppUrl(
              resolveClinicWhatsapp(defaults.clinicProfile?.whatsapp),
              renderPortalInboundTemplate(
                portalTemplates,
                'portal.support_wa',
                isAr ? 'ar' : 'en',
                {
                  clinicName: isAr
                    ? defaults.clinicProfile?.nameAr || ''
                    : defaults.clinicProfile?.nameEn || '',
                }
              ) ?? undefined
            ) || '#'
          }
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>{isAr ? 'محادثة واتساب مباشرة' : 'Direct WhatsApp Chat'}</span>
        </a>
        <div className="text-[10px] text-slate-600 text-center font-mono">
          {defaults.workingHoursStart && defaults.workingHoursEnd
            ? isAr
              ? `السبت - الخميس: ${defaults.workingHoursStart} - ${defaults.workingHoursEnd}`
              : `Sat - Thu: ${defaults.workingHoursStart} - ${defaults.workingHoursEnd}`
            : isAr
              ? 'السبت - الخميس: 10:00 ص - 10:00 م'
              : 'Sat - Thu: 10:00 AM - 10:00 PM'}
        </div>
      </div>
    </aside>
  </div>
</div>
  );
}
