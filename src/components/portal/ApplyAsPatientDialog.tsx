'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { DateInput } from '@/components/ui/date-input';
import {
  PhoneNumberField,
  LocationCascadeFields,
  GenderSelectorField,
  type LocationCascadeValue,
} from '@/components/forms';
import { Sparkles, CheckCircle2, AlertCircle, Loader2, User, MessageCircle, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AUTH_CONFIG } from '@/config/auth';
import { getAuthCopy } from '@/copy/auth';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { getCountryEnglishName } from '@/lib/locations/location-helpers';
import {
  createApplyAsPatientSchema,
  type ApplyAsPatientInput,
} from '@/modules/patients/domain/patient.types';
import { applyAsPatientAction } from '@/modules/patients/application/apply-as-patient.action';
import { refreshPortalSession } from '@/lib/auth/refresh-session';
import { PORTAL_CUSTOMER_COPY_AR, type PortalCustomerCopy } from '@/copy/portal-customer.ar';
import { PORTAL_CUSTOMER_COPY_EN } from '@/copy/portal-customer.en';
import { getFormFieldsCopy } from '@/copy/forms';

export interface ApplyAsPatientDialogProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string;
  defaultName?: string;
  defaultEmail?: string;
  onSuccess?: (patientId: string) => void;
}

type DialogCopy = PortalCustomerCopy['applyPatientDialog'];

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

interface SuccessViewProps {
  patientId: string;
  copy: DialogCopy;
  onFinish: () => void;
}

function ApplyAsPatientSuccessView({ patientId, copy, onFinish }: SuccessViewProps) {
  return (
    <div className="p-6 sm:p-8 text-center space-y-4">
      <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto animate-in zoom-in-75">
        <CheckCircle2 className="w-9 h-9" />
      </div>
      <h3 className="text-2xl font-extrabold text-[#1C3B2B] tracking-tight">
        {copy.successTitle}
      </h3>
      <p className="text-[#56685E] text-sm max-w-md mx-auto leading-relaxed">
        {copy.successDescription}
      </p>
      <div className="inline-block bg-[#F9F8F6] border border-[#C59B48]/40 px-6 py-3 rounded-2xl shadow-xs">
        <span className="text-[#1C3B2B] font-mono font-black text-2xl tracking-wider">
          {patientId}
        </span>
      </div>
      <p className="text-xs font-medium text-[#56685E]">{copy.successTierNote}</p>
      <div className="pt-3">
        <button
          type="button"
          onClick={onFinish}
          className="w-full py-3.5 px-6 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] text-white font-bold text-sm transition shadow-md cursor-pointer"
        >
          {copy.successCta}
        </button>
      </div>
    </div>
  );
}

export function ApplyAsPatientDialog({
  isOpen,
  onClose,
  customerId,
  defaultName = '',
  defaultEmail = '',
  onSuccess,
}: ApplyAsPatientDialogProps) {
  const { locale, config } = useSafeLocale();
  const activeLang: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const copy = (activeLang === 'en' ? PORTAL_CUSTOMER_COPY_EN : PORTAL_CUSTOMER_COPY_AR)
    .applyPatientDialog;
  const formCopy = getFormFieldsCopy(activeLang);
  const schema = useMemo(() => createApplyAsPatientSchema(activeLang), [activeLang]);

  const [serverError, setServerError] = useState<string | null>(null);
  const [existingClinicState, setExistingClinicState] = useState<null | 'claimable' | 'family'>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpFeedback, setOtpFeedback] = useState<string | null>(null);
  const [createdPatientId, setCreatedPatientId] = useState<string | null>(null);
  const authCopy = getAuthCopy(activeLang);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ApplyAsPatientInput>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      customerId: customerId || '',
      patientName: defaultName,
      sex: 'Female',
      dob: '',
      mobile: '',
      country: 'Egypt',
      countryCode: 'EG',
      phoneCountry: 'eg',
      governorate: '',
      city: '',
      healthGoals: '',
    },
  });

  const watchedCountryCode = useWatch({ control, name: 'countryCode' }) || 'EG';
  const watchedPhoneCountry = useWatch({ control, name: 'phoneCountry' }) || 'eg';
  const watchedMobile = useWatch({ control, name: 'mobile' }) || '';
  const watchedGovernorate = useWatch({ control, name: 'governorate' }) || '';
  const watchedCity = useWatch({ control, name: 'city' }) || '';

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  useEffect(() => {
    setValue('customerId', customerId || '', { shouldValidate: false });
  }, [customerId, setValue]);

  useEffect(() => {
    if (!isOpen) return;
    reset({
      customerId: customerId || '',
      patientName: defaultName,
      sex: 'Female',
      dob: '',
      mobile: '',
      country: 'Egypt',
      countryCode: 'EG',
      phoneCountry: 'eg',
      governorate: '',
      city: '',
      healthGoals: '',
    });

    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    let active = true;
    fetch('/api/geo-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((geo: { country?: string } | null) => {
        if (!active || !geo?.country || geo.country.length !== 2) return;
        const isoUpper = geo.country.toUpperCase();
        setValue('countryCode', isoUpper, { shouldValidate: false });
        setValue('country', getCountryEnglishName(isoUpper), { shouldValidate: false });
        setValue('phoneCountry', isoUpper.toLowerCase(), { shouldValidate: false });
      })
      .catch(() => {
        // Default EG values remain active if GeoIP endpoint is unavailable
      });

    return () => {
      active = false;
    };
  }, [isOpen, customerId, defaultName, reset, setValue]);

  const handleClose = () => {
    setServerError(null);
    setExistingClinicState(null);
    setOtpSent(false);
    setOtpCode('');
    setOtpFeedback(null);
    setOtpCooldown(0);
    if (createdPatientId) {
      handleFinishAndReload();
      return;
    }
    setCreatedPatientId(null);
    onClose();
  };

  const handleSendClaimOtp = async () => {
    setServerError(null);
    setOtpFeedback(null);
    setOtpBusy(true);
    try {
      const res = await fetch(AUTH_CONFIG.endpoints.otpSend, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: watchedMobile,
          phoneCountry: watchedPhoneCountry,
          purpose: 'claim_medical_file',
          locale: activeLang,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
      };
      if (!res.ok || !data.success) {
        setServerError(data.error || authCopy.otp.errors.dispatchFailed);
        if (data.retryAfterSeconds) setOtpCooldown(data.retryAfterSeconds);
        return;
      }
      setOtpSent(true);
      setOtpCooldown(data.cooldownSeconds || AUTH_CONFIG.otp.resendCooldownSeconds);
      setOtpFeedback(authCopy.otp.codeSentSuccess);
    } catch {
      setServerError(authCopy.errors.networkError);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyClaimOtp = async () => {
    setServerError(null);
    setOtpBusy(true);
    try {
      const res = await fetch(AUTH_CONFIG.endpoints.otpVerifyClaim, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: watchedMobile,
          phoneCountry: watchedPhoneCountry,
          code: otpCode.trim(),
          locale: activeLang,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        patientId?: string;
        error?: string;
      };
      if (!res.ok || !data.success || !data.patientId) {
        setServerError(data.error || authCopy.otp.errors.invalidOrExpiredCode);
        return;
      }
      await refreshPortalSession();
      setCreatedPatientId(data.patientId);
      onSuccess?.(data.patientId);
    } catch {
      setServerError(authCopy.errors.networkError);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleLocationChange = (next: LocationCascadeValue) => {
    setValue('countryCode', next.countryCode, { shouldValidate: true });
    setValue('country', next.countryName, { shouldValidate: true });
    setValue('governorate', next.governorate, { shouldValidate: true });
    setValue('city', next.city, { shouldValidate: true });
    if (next.countryCode.toLowerCase() !== watchedPhoneCountry) {
      setValue('phoneCountry', next.countryCode.toLowerCase(), { shouldValidate: false });
    }
  };

  const onValidSubmit = async (data: ApplyAsPatientInput) => {
    setServerError(null);
    setExistingClinicState(null);
    setOtpSent(false);
    setOtpCode('');
    setOtpFeedback(null);
    try {
      const res = await applyAsPatientAction(data);
      if (res.success && res.patientId) {
        await refreshPortalSession();
        setCreatedPatientId(res.patientId);
        onSuccess?.(res.patientId);
        return;
      }

      if (res.code === 'EXISTING_CLINIC_PATIENT') {
        setExistingClinicState('claimable');
        return;
      }
      if (res.code === 'EXISTING_CLINIC_PATIENT_FAMILY') {
        setExistingClinicState('family');
        return;
      }

      if (res.fieldErrors) {
        for (const [field, msg] of Object.entries(res.fieldErrors)) {
          setError(field as keyof ApplyAsPatientInput, { type: 'server', message: msg });
        }
      }
      setServerError(res.error || copy.genericSubmitError);
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : copy.unexpectedError);
    }
  };

  const handleFinishAndReload = () => {
    setCreatedPatientId(null);
    setServerError(null);
    onClose();
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        dir={config.dir}
        className={cn(
          'max-w-2xl max-h-[92vh] overflow-y-auto p-0 gap-0 border-0 bg-white text-[#1C3B2B] rounded-[24px]',
          'shadow-[0_32px_70px_-14px_rgba(9,21,14,0.45)] ring-1 ring-[#C59B48]/30',
          '[&>button:last-child]:text-white/85 [&>button:last-child]:hover:bg-white/15 [&>button:last-child]:hover:text-white'
        )}
      >
        {createdPatientId ? (
          <ApplyAsPatientSuccessView
            patientId={createdPatientId}
            copy={copy}
            onFinish={handleFinishAndReload}
          />
        ) : (
          <>
            {/* Nutrishift Clinical Forest & Ochre Header */}
            <DialogHeader
              className="relative overflow-hidden px-6 pt-6 pb-5 text-start text-white space-y-1.5"
              style={{
                background: 'linear-gradient(135deg, #163022 0%, #1C3B2B 55%, #27503B 100%)',
              }}
            >
              <div
                className="pointer-events-none absolute -top-12 -end-12 h-36 w-36 rounded-full opacity-25 blur-2xl"
                style={{ background: 'radial-gradient(circle, #C59B48 0%, transparent 70%)' }}
                aria-hidden="true"
              />
              <div className="relative inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 ring-1 ring-[#C59B48]/35 text-[#E7C67A] text-[11px] font-bold w-fit">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>{copy.badge}</span>
              </div>
              <DialogTitle className="relative text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                {copy.title}
              </DialogTitle>
              <DialogDescription className="relative text-emerald-100/85 text-xs sm:text-sm leading-relaxed">
                {copy.description}
                {defaultEmail && (
                  <span className="block mt-1.5 text-xs text-[#E7C67A] font-mono">
                    {copy.linkedEmailPrefix} {defaultEmail}
                  </span>
                )}
              </DialogDescription>
              <div
                className="absolute inset-x-0 bottom-0 h-[2px]"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, #C59B48 35%, #E7C67A 50%, #C59B48 65%, transparent 100%)',
                }}
                aria-hidden="true"
              />
            </DialogHeader>

            {/* Light Portal Form Body */}
            <form
              onSubmit={handleSubmit(onValidSubmit)}
              noValidate
              className="p-6 sm:p-7 space-y-5 text-start bg-white"
            >
              {(() => {
                if (existingClinicState) {
                  return (
                    <div
                      role="alert"
                      className="p-4 rounded-2xl bg-amber-50/90 border border-amber-300 text-amber-950 text-xs space-y-3"
                    >
                      <div className="flex items-center gap-2 font-extrabold text-amber-900">
                        <ShieldCheck className="w-4 h-4 shrink-0 text-[#1C3B2B]" />
                        <span>{copy.existingClinicFileTitle}</span>
                      </div>
                      <p className="leading-relaxed text-amber-900/90">
                        {existingClinicState === 'family'
                          ? copy.existingClinicFileFamilyDescription
                          : copy.existingClinicFileDescription}
                      </p>

                      {existingClinicState === 'claimable' && (
                        <div className="space-y-2.5 pt-1">
                          {otpFeedback && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-900 font-semibold">
                              {otpFeedback}
                            </div>
                          )}
                          {serverError && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-rose-800 font-semibold">
                              {serverError}
                            </div>
                          )}

                          {!otpSent ? (
                            <button
                              type="button"
                              disabled={otpBusy}
                              onClick={handleSendClaimOtp}
                              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
                            >
                              {otpBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <MessageCircle className="w-3.5 h-3.5 text-[#E7C67A]" />
                              )}
                              <span>
                                {otpBusy ? authCopy.otp.sendingCodeBtn : copy.otpClaimSendBtn}
                              </span>
                            </button>
                          ) : (
                            <div className="space-y-2.5 rounded-xl bg-white border border-amber-200 p-3">
                              <label
                                htmlFor="claim-otp-input"
                                className="block text-xs font-bold text-[#1C3B2B]"
                              >
                                {authCopy.otp.codeLabel}
                              </label>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  id="claim-otp-input"
                                  type="text"
                                  inputMode="numeric"
                                  maxLength={6}
                                  dir="ltr"
                                  value={otpCode}
                                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                                  placeholder={authCopy.otp.codePlaceholder}
                                  className="flex-1 h-10 rounded-xl border border-slate-300 px-3 text-center font-mono text-base font-extrabold tracking-[0.35em] text-[#1C3B2B] focus:border-[#1C3B2B] focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/15"
                                />
                                <button
                                  type="button"
                                  disabled={otpBusy || otpCode.length !== 6}
                                  onClick={handleVerifyClaimOtp}
                                  className="px-4 py-2 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                                >
                                  {otpBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                  <span>
                                    {otpBusy ? authCopy.otp.verifyingBtn : copy.otpClaimVerifyBtn}
                                  </span>
                                </button>
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-slate-500">
                                {otpCooldown > 0 ? (
                                  <span>{authCopy.otp.resendWait(otpCooldown)}</span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={otpBusy}
                                    onClick={handleSendClaimOtp}
                                    className="font-bold text-[#1C3B2B] hover:underline cursor-pointer"
                                  >
                                    {authCopy.otp.resendCodeBtn}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {defaultEmail && (
                        <div className="pt-1 flex flex-wrap items-center gap-1.5 font-semibold text-[#1C3B2B]">
                          <span>{copy.existingClinicFileEmailHint}</span>
                          <span className="font-mono bg-white border border-amber-200 px-2 py-0.5 rounded-md">
                            {defaultEmail}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }
                const bannerError = serverError || errors.customerId?.message;
                if (!bannerError) return null;
                return (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                    <span>{bannerError}</span>
                  </div>
                );
              })()}

              {/* Full Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="intake-name"
                  className="block text-[13px] font-bold text-[#1C3B2B] tracking-tight"
                >
                  {copy.fullNameLabel} <span className="text-rose-500">*</span>
                </label>
                <div className="relative flex items-center group">
                  <User
                    className="pointer-events-none absolute start-3.5 w-4 h-4 text-[#56685E]/70 group-focus-within:text-[#1C3B2B] transition-colors"
                    aria-hidden="true"
                  />
                  <input
                    id="intake-name"
                    type="text"
                    disabled={isSubmitting}
                    placeholder={copy.fullNamePlaceholder}
                    aria-invalid={Boolean(errors.patientName)}
                    {...register('patientName')}
                    className={cn(
                      'w-full h-11 rounded-xl border ps-10 pe-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-4',
                      errors.patientName
                        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/10'
                        : 'border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-[#1C3B2B]/10'
                    )}
                  />
                </div>
                {errors.patientName?.message && (
                  <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.patientName.message}</span>
                  </p>
                )}
              </div>

              {/* Gender & Date of Birth */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Controller
                  name="sex"
                  control={control}
                  render={({ field }) => (
                    <GenderSelectorField
                      id="intake-sex"
                      value={field.value === 'Male' ? 'Male' : 'Female'}
                      onChange={field.onChange}
                      error={errors.sex?.message}
                      disabled={isSubmitting}
                      locale={activeLang}
                    />
                  )}
                />

                <div className="space-y-1.5">
                  <label
                    htmlFor="intake-dob"
                    className="block text-[13px] font-bold text-[#1C3B2B] tracking-tight"
                  >
                    {copy.dobLabel} <span className="text-rose-500">*</span>
                  </label>
                  <Controller
                    name="dob"
                    control={control}
                    render={({ field }) => (
                      <DateInput
                        id="intake-dob"
                        name={field.name}
                        value={field.value}
                        max={getTodayIsoDate()}
                        disabled={isSubmitting}
                        placeholder={formCopy.date.placeholder}
                        onChange={(e) => field.onChange(e.target.value)}
                        onBlur={field.onBlur}
                        className={cn(
                          'h-11 rounded-xl',
                          errors.dob
                            ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/10'
                            : 'border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-[#1C3B2B]/10'
                        )}
                      />
                    )}
                  />
                  {errors.dob?.message && (
                    <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.dob.message}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Canonical International Phone Field */}
              <Controller
                name="mobile"
                control={control}
                render={({ field }) => (
                  <PhoneNumberField
                    id="intake-mobile"
                    name={field.name}
                    value={field.value}
                    countryCode={watchedPhoneCountry}
                    required
                    disabled={isSubmitting}
                    locale={activeLang}
                    error={errors.mobile?.message}
                    onBlur={field.onBlur}
                    onChange={(cleaned, iso2) => {
                      field.onChange(cleaned);
                      if (iso2 !== watchedPhoneCountry) {
                        setValue('phoneCountry', iso2, { shouldValidate: false });
                        const upper = iso2.toUpperCase();
                        setValue('countryCode', upper, { shouldValidate: false });
                        setValue('country', getCountryEnglishName(upper), { shouldValidate: false });
                        setValue('governorate', '', { shouldValidate: false });
                        setValue('city', '', { shouldValidate: false });
                      }
                    }}
                  />
                )}
              />

              {/* Canonical Cascading Location Fields (Country -> Governorate -> Searchable City) */}
              <div className="rounded-2xl border border-[#E6EAE7] bg-[#F9F8F6]/60 p-4">
                <LocationCascadeFields
                  idPrefix="intake"
                  countryCode={watchedCountryCode}
                  governorate={watchedGovernorate}
                  city={watchedCity}
                  onChange={handleLocationChange}
                  locale={activeLang}
                  disabled={isSubmitting}
                  countryError={errors.country?.message}
                  governorateError={errors.governorate?.message}
                  cityError={errors.city?.message}
                />
              </div>

              {/* Health Goals / Medical Background */}
              <div className="space-y-1.5">
                <label
                  htmlFor="intake-goals"
                  className="block text-[13px] font-bold text-[#1C3B2B] tracking-tight"
                >
                  {copy.healthGoalsLabel}
                </label>
                <textarea
                  id="intake-goals"
                  rows={2}
                  disabled={isSubmitting}
                  placeholder={copy.healthGoalsPlaceholder}
                  aria-invalid={Boolean(errors.healthGoals)}
                  {...register('healthGoals')}
                  className={cn(
                    'w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-4 resize-none',
                    errors.healthGoals
                      ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/10'
                      : 'border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-[#1C3B2B]/10'
                  )}
                />
                {errors.healthGoals?.message && (
                  <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.healthGoals.message}</span>
                  </p>
                )}
              </div>

              {/* Footer Actions */}
              <div className="pt-3 border-t border-[#E6EAE7] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-[#F9F8F6] text-[#1C3B2B] text-sm font-bold transition cursor-pointer disabled:opacity-50"
                >
                  {copy.cancelCta}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] text-white text-sm font-bold flex items-center gap-2 transition disabled:opacity-50 shadow-md shadow-[#1C3B2B]/15 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{copy.submittingCta}</span>
                    </>
                  ) : (
                    <span>{copy.submitCta}</span>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
