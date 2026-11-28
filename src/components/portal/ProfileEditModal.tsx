'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Briefcase, Home, Loader2, Lock, Sparkles, User } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DateInput } from '@/components/ui/date-input';
import {
  GenderSelectorField,
  LocationCascadeFields,
  PhoneNumberField,
  type LocationCascadeValue,
} from '@/components/forms';
import { cn } from '@/lib/utils';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { PORTAL_BLOOD_GROUPS, PORTAL_MARITAL_STATUSES } from '@/config/portal-profile';
import { getPortalProfileCopy } from '@/copy/portal-profile';
import {
  createUpdatePortalProfileSchema,
  type PortalProfileSnapshot,
  type UpdatePortalProfileInput,
} from '@/modules/patients/domain/portal-profile.types';
import { updatePortalProfileAction } from '@/actions/portal-profile';

export interface ProfileEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshot: PortalProfileSnapshot;
  onSuccess: (updated: PortalProfileSnapshot) => void;
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildFormDefaults(snapshot: PortalProfileSnapshot): UpdatePortalProfileInput {
  return {
    fullName: snapshot.fullName || '',
    mobile: snapshot.mobile || '',
    phoneCountry: (snapshot.countryCode || 'EG').toLowerCase(),
    country: snapshot.country || 'Egypt',
    countryCode: (snapshot.countryCode || 'EG').toUpperCase(),
    governorate: snapshot.governorate || '',
    city: snapshot.city || '',
    addressLine1: snapshot.addressLine1 || '',
    dob: snapshot.dob || '',
    sex: snapshot.sex ?? (snapshot.kind === 'patient' ? 'Female' : null),
    bloodGroup: snapshot.bloodGroup ?? '',
    maritalStatus: snapshot.maritalStatus ?? '',
    occupation: snapshot.occupation || '',
  };
}

/**
 * Self-service profile & address editor modal styled in Nutrishift's light clinical theme.
 */
export function ProfileEditModal({
  isOpen,
  onClose,
  snapshot,
  onSuccess,
}: ProfileEditModalProps) {
  const { locale, config } = useSafeLocale();
  const activeLang: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const copy = getPortalProfileCopy(activeLang);
  const modalCopy = copy.editModal;
  const cardCopy = copy.accountCard;
  const isPatient = snapshot.kind === 'patient';
  const schema = useMemo(() => createUpdatePortalProfileSchema(activeLang), [activeLang]);

  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdatePortalProfileInput>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: buildFormDefaults(snapshot),
  });

  const watchedCountryCode = useWatch({ control, name: 'countryCode' }) || 'EG';
  const watchedPhoneCountry = useWatch({ control, name: 'phoneCountry' }) || 'eg';
  const watchedGovernorate = useWatch({ control, name: 'governorate' }) || '';
  const watchedCity = useWatch({ control, name: 'city' }) || '';

  useEffect(() => {
    if (!isOpen) return;
    reset(buildFormDefaults(snapshot));
  }, [isOpen, snapshot, reset]);

  const handleClose = () => {
    setServerError(null);
    onClose();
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

  const onValidSubmit = async (data: UpdatePortalProfileInput) => {
    setServerError(null);
    try {
      const result = await updatePortalProfileAction(data, activeLang);
      if (result.success && result.profile) {
        onSuccess(result.profile);
        onClose();
        return;
      }

      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          setError(field as keyof UpdatePortalProfileInput, { type: 'server', message });
        }
      }
      setServerError(result.error || modalCopy.validation.genericSaveError);
    } catch (err: unknown) {
      setServerError(
        err instanceof Error ? err.message : modalCopy.validation.unexpectedError
      );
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
        <DialogHeader
          className="relative overflow-hidden px-6 pt-6 pb-5 text-start text-white space-y-1.5"
          style={{
            background: 'linear-gradient(135deg, #163022 0%, #1C3B2B 55%, #27503B 100%)',
          }}
        >
          <div className="relative inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 ring-1 ring-[#C59B48]/35 text-[#E7C67A] text-[11px] font-bold w-fit">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>{modalCopy.badge}</span>
          </div>
          <DialogTitle className="relative text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {modalCopy.title}
          </DialogTitle>
          <DialogDescription className="relative text-emerald-100/85 text-xs sm:text-sm leading-relaxed">
            {isPatient ? modalCopy.descriptionPatient : modalCopy.descriptionCustomer}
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

        <form
          onSubmit={handleSubmit(onValidSubmit)}
          noValidate
          className="p-6 sm:p-7 space-y-5 text-start bg-white"
        >
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Read-only Email */}
          <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 px-3.5 py-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[#56685E]">
                {modalCopy.emailReadonlyLabel}
              </span>
              <Lock className="w-3.5 h-3.5 text-[#56685E]" aria-hidden="true" />
            </div>
            <div dir="ltr" className="text-sm font-mono font-bold text-[#1C3B2B]">
              {snapshot.email}
            </div>
            <p className="text-[11px] text-[#56685E] m-0">{modalCopy.emailImmutableHint}</p>
          </div>

          {/* Full Name */}
          <div className="space-y-1.5">
            <label htmlFor="profile-edit-name" className="block text-[13px] font-bold text-[#1C3B2B]">
              {modalCopy.fullNameLabel} <span className="text-rose-500">*</span>
            </label>
            <div className="relative flex items-center group">
              <User
                className="pointer-events-none absolute start-3.5 w-4 h-4 text-[#56685E]/70 group-focus-within:text-[#1C3B2B]"
                aria-hidden="true"
              />
              <input
                id="profile-edit-name"
                type="text"
                disabled={isSubmitting}
                placeholder={modalCopy.fullNamePlaceholder}
                aria-invalid={Boolean(errors.fullName)}
                {...register('fullName')}
                className={cn(
                  'w-full h-11 rounded-xl border ps-10 pe-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-4',
                  errors.fullName
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/10'
                    : 'border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-[#1C3B2B]/10'
                )}
              />
            </div>
            {errors.fullName?.message && (
              <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.fullName.message}</span>
              </p>
            )}
          </div>

          {/* Contact & Residence */}
          <div className="space-y-4 pt-1 border-t border-slate-100">
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#56685E]">
              {modalCopy.residencyHeading}
            </h4>

            <Controller
              name="mobile"
              control={control}
              render={({ field }) => (
                <PhoneNumberField
                  id="profile-edit-mobile"
                  value={field.value}
                  countryCode={watchedPhoneCountry}
                  onChange={(phoneValue, nextIso) => {
                    field.onChange(phoneValue);
                    setValue('phoneCountry', nextIso, { shouldValidate: false });
                  }}
                  error={errors.mobile?.message}
                  disabled={isSubmitting}
                  required
                  locale={activeLang}
                />
              )}
            />

            <LocationCascadeFields
              idPrefix="profile-edit"
              countryCode={watchedCountryCode}
              governorate={watchedGovernorate}
              city={watchedCity}
              onChange={handleLocationChange}
              locale={activeLang}
              disabled={isSubmitting}
              countryRequired
              countryError={errors.country?.message}
              governorateError={errors.governorate?.message}
              cityError={errors.city?.message}
            />

            <div className="space-y-1.5">
              <label htmlFor="profile-edit-line1" className="block text-[13px] font-bold text-[#1C3B2B]">
                {modalCopy.addressLine1Label}
              </label>
              <div className="relative flex items-center group">
                <Home
                  className="pointer-events-none absolute start-3.5 w-4 h-4 text-[#56685E]/70"
                  aria-hidden="true"
                />
                <input
                  id="profile-edit-line1"
                  type="text"
                  disabled={isSubmitting}
                  placeholder={modalCopy.addressLine1Placeholder}
                  {...register('addressLine1')}
                  className="w-full h-11 rounded-xl border border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 ps-10 pe-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              {errors.addressLine1?.message && (
                <p role="alert" className="text-xs font-semibold text-rose-600">
                  {errors.addressLine1.message}
                </p>
              )}
            </div>
          </div>

          {/* Patient-Only Clinical Demographics */}
          {isPatient && (
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#56685E]">
                {modalCopy.clinicalDemographicsHeading}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Controller
                  name="sex"
                  control={control}
                  render={({ field }) => (
                    <GenderSelectorField
                      id="profile-edit-sex"
                      value={field.value === 'Male' ? 'Male' : 'Female'}
                      onChange={field.onChange}
                      error={errors.sex?.message}
                      disabled={isSubmitting}
                      locale={activeLang}
                    />
                  )}
                />

                <div className="space-y-1.5">
                  <label htmlFor="profile-edit-dob" className="block text-[13px] font-bold text-[#1C3B2B]">
                    {modalCopy.dobLabel}
                  </label>
                  <Controller
                    name="dob"
                    control={control}
                    render={({ field }) => (
                      <DateInput
                        id="profile-edit-dob"
                        name={field.name}
                        value={field.value || ''}
                        max={getTodayIsoDate()}
                        disabled={isSubmitting}
                        onChange={(e) => field.onChange(e.target.value)}
                        onBlur={field.onBlur}
                        aria-invalid={Boolean(errors.dob)}
                        className="border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-[#1C3B2B]/10"
                      />
                    )}
                  />
                  {errors.dob?.message && (
                    <p role="alert" className="text-xs font-semibold text-rose-600">
                      {errors.dob.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="profile-edit-blood" className="block text-[13px] font-bold text-[#1C3B2B]">
                    {modalCopy.bloodGroupLabel}
                  </label>
                  <select
                    id="profile-edit-blood"
                    disabled={isSubmitting}
                    {...register('bloodGroup')}
                    className="w-full h-11 rounded-xl border border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 px-3.5 text-sm font-medium text-slate-900 focus:outline-none"
                  >
                    <option value="">{modalCopy.bloodGroupPlaceholder}</option>
                    {PORTAL_BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-edit-marital" className="block text-[13px] font-bold text-[#1C3B2B]">
                    {modalCopy.maritalStatusLabel}
                  </label>
                  <select
                    id="profile-edit-marital"
                    disabled={isSubmitting}
                    {...register('maritalStatus')}
                    className="w-full h-11 rounded-xl border border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 px-3.5 text-sm font-medium text-slate-900 focus:outline-none"
                  >
                    <option value="">{modalCopy.maritalStatusPlaceholder}</option>
                    {PORTAL_MARITAL_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {cardCopy.maritalStatusValues[status]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-edit-occupation" className="block text-[13px] font-bold text-[#1C3B2B]">
                  {modalCopy.occupationLabel}
                </label>
                <div className="relative flex items-center group">
                  <Briefcase
                    className="pointer-events-none absolute start-3.5 w-4 h-4 text-[#56685E]/70"
                    aria-hidden="true"
                  />
                  <input
                    id="profile-edit-occupation"
                    type="text"
                    disabled={isSubmitting}
                    placeholder={modalCopy.occupationPlaceholder}
                    {...register('occupation')}
                    className="w-full h-11 rounded-xl border border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 ps-10 pe-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Footer CTA */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition cursor-pointer"
            >
              {modalCopy.cancelCta}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              data-testid="profile-edit-submit-btn"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] disabled:opacity-60 text-white text-sm font-extrabold transition shadow-md cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{isSubmitting ? modalCopy.submittingCta : modalCopy.submitCta}</span>
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
