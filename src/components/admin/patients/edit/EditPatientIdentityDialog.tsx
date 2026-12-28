'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Country } from 'country-state-city';
import { AlertCircle, GitMerge, Info, Mail, UserRound } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import {
  PATIENT_EDITABLE_STATUSES,
  PATIENT_REFERRAL_SOURCE_VALUES,
} from '@/config/patient-profile';
import { PORTAL_MARITAL_STATUSES } from '@/config/portal-profile';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientDoc } from '@/lib/erpnext/types';
import { getCountries, getCountryEnglishName } from '@/lib/locations/location-helpers';
import {
  GenderSelectorField,
  OccupationComboboxField,
  PhoneNumberField,
} from '@/components/forms';
import { JobCompanyCombobox } from '@/components/admin/JobCompanyCombobox';
import { DateInput } from '@/components/ui/date-input';
import {
  createAdminUpdateIdentitySchema,
  inferPhoneCountryIso,
  type AdminPatientEditErrorCode,
  type AdminUpdateIdentityInput,
  type AdminUpdateIdentityParsed,
} from '@/modules/patients/domain/admin-patient-edit.types';
import { updatePatientIdentityAction } from '@/modules/patients/application/admin-edit-patient.actions';
import type { LinkPatientEmailConflict } from '@/modules/patients/application/link-patient-email.service';
import { isSyntheticPortalEmail } from '@/modules/patients/domain/synthetic-email';
import {
  dispatchPatientProfileRefreshEvent,
  PatientEditDialogShell,
} from './PatientEditDialogShell';

export interface EditPatientIdentityDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly profile: PatientDoc;
  readonly canManageStatus: boolean;
  readonly locale: AdminUiLocale;
  readonly onSaved?: () => void;
  readonly onRequestMerge?: (conflict: LinkPatientEmailConflict) => void;
}

const INPUT_CLASS =
  'w-full h-11 px-3.5 rounded-xl border border-slate-200/90 bg-[#F9F8F6] text-sm text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 focus:outline-none transition-all';

function resolveInitialCountryCode(country?: string | null): string {
  const clean = (country || '').trim();
  if (!clean) return 'EG';
  if (clean.length === 2) return clean.toUpperCase();
  const lower = clean.toLowerCase();
  if (lower === 'egypt' || lower === 'مصر') return 'EG';
  if (lower === 'saudi arabia' || lower === 'ksa' || lower === 'السعودية') return 'SA';
  if (lower === 'uae' || lower === 'united arab emirates' || lower === 'الإمارات') return 'AE';
  const match = Country.getAllCountries().find((c) => c.name.toLowerCase() === lower);
  return match?.isoCode || '';
}

function buildDefaultValues(profile: PatientDoc): AdminUpdateIdentityParsed {
  const countryCode = resolveInitialCountryCode(profile.country);
  const phoneCountry = inferPhoneCountryIso(profile.country, countryCode);
  const normalizedSex =
    profile.sex === 'Female' || profile.sex === 'Male' || profile.sex === 'Other'
      ? profile.sex
      : null;
  const normalizedMarital = (PORTAL_MARITAL_STATUSES as readonly string[]).includes(
    profile.marital_status || ''
  )
    ? (profile.marital_status as AdminUpdateIdentityParsed['maritalStatus'])
    : null;
  const normalizedStatus = (PATIENT_EDITABLE_STATUSES as readonly string[]).includes(
    profile.status || ''
  )
    ? (profile.status as AdminUpdateIdentityParsed['status'])
    : 'Active';

  const rawEmail = (profile.email || '').trim().toLowerCase();
  const initialEditableEmail = rawEmail && !isSyntheticPortalEmail(rawEmail) ? rawEmail : '';

  return {
    patientId: profile.name,
    expectedModified: profile.modified ?? undefined,
    patientName: profile.patient_name || profile.name,
    email: initialEditableEmail || null,
    mobile: profile.mobile || '',
    phoneCountry,
    country: profile.country || (countryCode ? getCountryEnglishName(countryCode) : ''),
    countryCode,
    dob: profile.dob || null,
    sex: normalizedSex,
    maritalStatus: normalizedMarital,
    occupation: profile.occupation || null,
    jobCompany: profile.custom_job_company || null,
    referralSource: profile.custom_referral_source || null,
    status: normalizedStatus,
  };
}

/**
 * Light-theme clinical dialog for staff to edit Patient identity, contact, and metadata fields.
 */
export function EditPatientIdentityDialog({
  open,
  onOpenChange,
  profile,
  canManageStatus,
  locale,
  onSaved,
  onRequestMerge,
}: EditPatientIdentityDialogProps): React.ReactElement {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverErrorCode, setServerErrorCode] = useState<AdminPatientEditErrorCode | null>(null);
  const [emailConflict, setEmailConflict] = useState<LinkPatientEmailConflict | null>(null);
  const hasSyntheticEmail = isSyntheticPortalEmail(profile.email);

  const copy = getPatientProfileCopy(locale);
  const editCopy = copy.dossier.edit;
  const dialogCopy = editCopy.identityDialog;
  const personalCopy = copy.dossier.personal;
  const schema = useMemo(() => createAdminUpdateIdentitySchema(locale), [locale]);
  const countries = useMemo(() => getCountries(locale === 'en'), [locale]);

  const form = useForm<AdminUpdateIdentityParsed>({
    resolver: zodResolver(schema) as Resolver<AdminUpdateIdentityParsed>,
    mode: 'onTouched',
    defaultValues: buildDefaultValues(profile),
  });

  const watchedPhoneCountry = useWatch({ control: form.control, name: 'phoneCountry' }) || 'eg';
  const watchedCountryCode = useWatch({ control: form.control, name: 'countryCode' }) || '';
  const watchedCountry = useWatch({ control: form.control, name: 'country' }) || '';
  const watchedMobile = useWatch({ control: form.control, name: 'mobile' }) || '';
  const watchedSex = useWatch({ control: form.control, name: 'sex' });
  const watchedMarital = useWatch({ control: form.control, name: 'maritalStatus' }) || '';
  const watchedReferral = useWatch({ control: form.control, name: 'referralSource' }) || '';

  const hasLegacyReferral =
    Boolean(watchedReferral) &&
    !(PATIENT_REFERRAL_SOURCE_VALUES as readonly string[]).includes(watchedReferral);
  const hasLegacyCountry =
    Boolean(watchedCountry) &&
    !countries.some(
      (c) =>
        c.value === watchedCountryCode ||
        getCountryEnglishName(c.value).toLowerCase() === watchedCountry.toLowerCase()
    );

  const handleReloadLatest = (): void => {
    setServerError(null);
    setServerErrorCode(null);
    router.refresh();
    dispatchPatientProfileRefreshEvent(profile.name);
    onOpenChange(false);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    setServerErrorCode(null);
    setEmailConflict(null);
    const payload: AdminUpdateIdentityInput = canManageStatus
      ? values
      : { ...values, status: undefined, email: undefined };
    const result = await updatePatientIdentityAction(payload, locale);

    if (!result.success) {
      setServerError(result.error);
      setServerErrorCode(result.code);
      if (result.emailConflict) {
        setEmailConflict(result.emailConflict);
      }
      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          form.setError(field as keyof AdminUpdateIdentityParsed, { message });
        }
      }
      return;
    }

    router.refresh();
    dispatchPatientProfileRefreshEvent(profile.name);
    onSaved?.();
    onOpenChange(false);
  });

  return (
    <PatientEditDialogShell
      open={open}
      onOpenChange={onOpenChange}
      title={dialogCopy.title}
      subtitle={dialogCopy.subtitle}
      icon={<UserRound className="w-4 h-4" />}
      locale={locale}
      isSubmitting={form.formState.isSubmitting}
      isDirty={form.formState.isDirty}
      errorMessage={serverError}
      errorCode={serverErrorCode}
      onReloadLatest={handleReloadLatest}
      onSubmit={onSubmit}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="edit-patient-name"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {dialogCopy.fullNameLabel}
            <span className="text-rose-500 ms-0.5">*</span>
          </label>
          <input
            id="edit-patient-name"
            type="text"
            placeholder={dialogCopy.fullNamePlaceholder}
            {...form.register('patientName')}
            className={INPUT_CLASS}
          />
          {form.formState.errors.patientName?.message && (
            <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{form.formState.errors.patientName.message}</span>
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <Controller
            control={form.control}
            name="mobile"
            render={({ field }) => (
              <PhoneNumberField
                id="edit-patient-mobile"
                value={field.value || ''}
                countryCode={watchedPhoneCountry}
                onChange={(cleaned, iso2) => {
                  field.onChange(cleaned);
                  form.setValue('phoneCountry', iso2, { shouldDirty: true });
                }}
                onBlur={field.onBlur}
                error={form.formState.errors.mobile?.message}
                locale={locale === 'en' ? 'en' : 'ar'}
              />
            )}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="edit-patient-dob" className="block text-[13px] font-bold text-[#1C3B2B]">
            {personalCopy.dobLabel}
          </label>
          <Controller
            control={form.control}
            name="dob"
            render={({ field }) => (
              <DateInput
                id="edit-patient-dob"
                value={field.value || ''}
                onChange={(e) => field.onChange(e.target.value || null)}
                className={INPUT_CLASS}
              />
            )}
          />
          {form.formState.errors.dob?.message && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {form.formState.errors.dob.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Controller
            control={form.control}
            name="sex"
            render={({ field }) => (
              <>
                <GenderSelectorField
                  id="edit-patient-sex"
                  label={personalCopy.sexLabel}
                  value={field.value === 'Male' ? 'Male' : field.value === 'Female' ? 'Female' : ('' as 'Female')}
                  onChange={(next) => field.onChange(next)}
                  required={false}
                  locale={locale === 'en' ? 'en' : 'ar'}
                />
                {watchedSex === 'Other' && (
                  <p className="text-[11px] font-medium text-amber-700 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    <span>{dialogCopy.otherSexNotice}</span>
                  </p>
                )}
              </>
            )}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-patient-country"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {personalCopy.countryLabel}
          </label>
          <select
            id="edit-patient-country"
            value={watchedCountryCode || (hasLegacyCountry ? watchedCountry : '')}
            onChange={(e) => {
              const code = e.target.value;
              if (!code) {
                form.setValue('countryCode', '', { shouldDirty: true });
                form.setValue('country', '', { shouldDirty: true });
                return;
              }
              const matched = countries.find((c) => c.value === code);
              if (matched) {
                form.setValue('countryCode', matched.value, { shouldDirty: true });
                form.setValue('country', getCountryEnglishName(matched.value), { shouldDirty: true });
              } else {
                form.setValue('countryCode', '', { shouldDirty: true });
                form.setValue('country', code, { shouldDirty: true });
              }
            }}
            className={INPUT_CLASS}
          >
            <option value="">{dialogCopy.countryPlaceholder}</option>
            {hasLegacyCountry && <option value={watchedCountry}>{watchedCountry}</option>}
            {countries.map((countryOption) => (
              <option key={countryOption.value} value={countryOption.value}>
                {countryOption.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-patient-marital"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {personalCopy.maritalStatusLabel}
          </label>
          <select
            id="edit-patient-marital"
            value={watchedMarital}
            onChange={(e) =>
              form.setValue(
                'maritalStatus',
                (e.target.value || null) as AdminUpdateIdentityParsed['maritalStatus'],
                { shouldDirty: true }
              )
            }
            className={INPUT_CLASS}
          >
            <option value="">{dialogCopy.maritalStatusPlaceholder}</option>
            {PORTAL_MARITAL_STATUSES.map((statusOption) => (
              <option key={statusOption} value={statusOption}>
                {editCopy.maritalStatuses[statusOption] ?? statusOption}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Controller
            control={form.control}
            name="occupation"
            render={({ field }) => (
              <OccupationComboboxField
                id="edit-patient-occupation"
                label={personalCopy.occupationLabel}
                placeholder={dialogCopy.occupationPlaceholder}
                value={field.value || ''}
                onChange={(val) => field.onChange(val || null)}
                locale={locale === 'en' ? 'en' : 'ar'}
                error={form.formState.errors.occupation?.message}
                allowCreate
              />
            )}
          />
        </div>

        <div className="space-y-1.5">
          <Controller
            control={form.control}
            name="jobCompany"
            render={({ field }) => (
              <JobCompanyCombobox
                id="edit-patient-job-company"
                label={personalCopy.employerLabel}
                value={field.value || ''}
                onChange={(val) => field.onChange(val || null)}
                countryCode={watchedCountryCode || undefined}
                phoneNumber={watchedMobile || undefined}
              />
            )}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-patient-referral"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {personalCopy.referralSourceLabel}
          </label>
          <select
            id="edit-patient-referral"
            value={watchedReferral}
            onChange={(e) =>
              form.setValue('referralSource', e.target.value || null, { shouldDirty: true })
            }
            className={INPUT_CLASS}
          >
            <option value="">{dialogCopy.referralSourcePlaceholder}</option>
            {hasLegacyReferral && <option value={watchedReferral}>{watchedReferral}</option>}
            {PATIENT_REFERRAL_SOURCE_VALUES.map((val) => (
              <option key={val} value={val}>
                {editCopy.referralSources[val] ?? val}
              </option>
            ))}
          </select>
        </div>

        {canManageStatus && (
          <div className="space-y-1.5">
            <label
              htmlFor="edit-patient-status"
              className="block text-[13px] font-bold text-[#1C3B2B]"
            >
              {dialogCopy.statusLabel}
            </label>
            <select
              id="edit-patient-status"
              {...form.register('status')}
              className={INPUT_CLASS}
            >
              <option value="Active">{dialogCopy.statusActive}</option>
              <option value="Disabled">{dialogCopy.statusDisabled}</option>
            </select>
          </div>
        )}
      </div>

      {canManageStatus ? (
        <div className="rounded-2xl border border-emerald-200/80 bg-[#F9F8F6] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="edit-patient-email"
              className="flex items-center gap-1.5 text-[13px] font-bold text-[#1C3B2B]"
            >
              <Mail className="w-4 h-4 text-[#C59B48]" />
              <span>{dialogCopy.emailLabel}</span>
            </label>
            {hasSyntheticEmail && profile.email && (
              <span className="text-[11px] font-mono font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                {profile.email}
              </span>
            )}
          </div>
          <input
            id="edit-patient-email"
            type="email"
            dir="ltr"
            placeholder={dialogCopy.emailPlaceholder}
            {...form.register('email')}
            className={INPUT_CLASS}
          />
          {form.formState.errors.email?.message && (
            <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{form.formState.errors.email.message}</span>
            </p>
          )}
          <p className="text-[11px] text-[#56685E] leading-relaxed">
            {hasSyntheticEmail ? dialogCopy.emailSyntheticNotice : dialogCopy.emailEditHint}
          </p>
          {emailConflict &&
            (emailConflict.kind === 'orphan_customer' || emailConflict.kind === 'other_patient') &&
            onRequestMerge && (
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onRequestMerge(emailConflict);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold transition cursor-pointer"
              >
                <GitMerge className="w-3.5 h-3.5 text-[#E7C67A]" />
                <span>{dialogCopy.emailConflictMergeCta}</span>
              </button>
            )}
        </div>
      ) : (
        <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-[#56685E]">
          <Info className="w-4 h-4 text-[#C59B48] shrink-0 mt-0.5" />
          <span>{dialogCopy.emailReadOnlyHint}</span>
        </div>
      )}
    </PatientEditDialogShell>
  );
}
