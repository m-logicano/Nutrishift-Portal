'use client';

import React, { useMemo, useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  GitMerge,
  Info,
  KeyRound,
  Loader2,
  Mail,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  PatientSearchCombobox,
  type SelectedPatient,
} from '@/components/admin/PatientSearchCombobox';
import { PhoneNumberField } from '@/components/forms/PhoneNumberField';
import { PasswordStrengthMeter } from '@/components/portal/auth/PasswordStrengthMeter';
import { generateStrongPortalPassword } from '@/lib/auth/password-generator';
import { AUTH_CONFIG } from '@/config/auth';
import { USER_PROVISIONING_CONFIG } from '@/config/staff-management';
import { getStaffManagementCopy, type StaffCopyLocale } from '@/copy/staff-management';
import {
  buildProvisionPortalAccountSchema,
  type ProvisionPortalAccountInput,
} from '@/modules/auth/domain/staff-user-schemas';
import {
  provisionPortalAccountAction,
  type ProvisionPortalAccountResult,
} from '@/modules/auth/application/portal-users.action';
import type { LinkPatientEmailConflict } from '@/modules/patients/application/link-patient-email.service';
import { CredentialsReceiptCard } from './CredentialsReceiptCard';

export interface ProvisionPortalAccountInitialPatient {
  readonly patientId: string;
  readonly patientName: string;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly customFamilyRole?: string | null;
}

export interface ProvisionPortalAccountDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initialPatient?: ProvisionPortalAccountInitialPatient;
  readonly onProvisioned?: (result: ProvisionPortalAccountResult) => void;
  readonly onRequestMerge?: (conflict: LinkPatientEmailConflict) => void;
  readonly locale?: StaffCopyLocale;
}

function normalizeInitialEmail(rawEmail: string | null | undefined): {
  editableEmail: string;
  isSynthetic: boolean;
} {
  const clean = (rawEmail || '').trim().toLowerCase();
  if (!clean) return { editableEmail: '', isSynthetic: false };
  if (clean.endsWith(USER_PROVISIONING_CONFIG.syntheticEmailDomain)) {
    return { editableEmail: '', isSynthetic: true };
  }
  return { editableEmail: clean, isSynthetic: false };
}

export function ProvisionPortalAccountDialog({
  open,
  onOpenChange,
  initialPatient,
  onProvisioned,
  onRequestMerge,
  locale = 'ar',
}: ProvisionPortalAccountDialogProps): React.ReactElement | null {
  const copy = getStaffManagementCopy(locale);
  const schema = useMemo(() => buildProvisionPortalAccountSchema(locale), [locale]);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [emailConflict, setEmailConflict] = useState<LinkPatientEmailConflict | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(() =>
    initialPatient
      ? {
          patientId: initialPatient.patientId,
          patientName: initialPatient.patientName,
          email: initialPatient.email || '',
          phone: initialPatient.phone || '',
        }
      : null
  );
  const [receipt, setReceipt] = useState<{
    result: ProvisionPortalAccountResult;
    password: string;
  } | null>(null);

  const initialEmailMeta = normalizeInitialEmail(initialPatient?.email);
  const isLockedToPatient = Boolean(initialPatient);

  const form = useForm<ProvisionPortalAccountInput>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: initialPatient
      ? {
          mode: 'existing_patient',
          authMethod: initialEmailMeta.isSynthetic || !initialEmailMeta.editableEmail
            ? 'google_email_only'
            : 'email_password',
          patientId: initialPatient.patientId,
          email: initialEmailMeta.editableEmail,
          password: '',
          resetPasswordIfExists: Boolean(initialEmailMeta.editableEmail),
          fullNameHint: initialPatient.patientName,
        }
      : {
          mode: 'existing_patient',
          authMethod: 'google_email_only',
          patientId: '',
          email: '',
          password: '',
          resetPasswordIfExists: false,
          fullNameHint: '',
        },
  });

  const activeMode = useWatch({ control: form.control, name: 'mode' });
  const watchedAuthMethod = useWatch({ control: form.control, name: 'authMethod' });
  const isGoogleEmailOnly =
    activeMode === 'existing_patient' && watchedAuthMethod === 'google_email_only';
  const watchedEmail = useWatch({ control: form.control, name: 'email' });
  const watchedPassword = useWatch({ control: form.control, name: 'password' });
  const watchedFullName = useWatch({
    control: form.control,
    name: activeMode === 'new_customer' ? 'fullName' : 'fullNameHint',
  });
  const watchedPhoneCountry = useWatch({
    control: form.control,
    name: 'phoneCountryCode',
  });

  const activeEmailMeta = normalizeInitialEmail(selectedPatient?.email);
  const activeFamilyRole = selectedPatient?.customFamilyRole ?? initialPatient?.customFamilyRole;
  const isFamilyDependent =
    Boolean(activeFamilyRole) && activeFamilyRole !== 'Primary Account Holder';

  const handleClose = (nextOpen: boolean): void => {
    if (!nextOpen) {
      setServerError(null);
      setEmailConflict(null);
      setReceipt(null);
      setShowPassword(false);
      if (!initialPatient) {
        setSelectedPatient(null);
        form.reset({
          mode: 'existing_patient',
          authMethod: 'google_email_only',
          patientId: '',
          email: '',
          password: '',
          resetPasswordIfExists: false,
          fullNameHint: '',
        });
      } else {
        form.reset();
      }
    }
    onOpenChange(nextOpen);
  };

  const handleModeSwitch = (nextMode: 'existing_patient' | 'new_customer'): void => {
    if (isLockedToPatient) return;
    setServerError(null);
    setEmailConflict(null);
    if (nextMode === 'existing_patient') {
      form.reset({
        mode: 'existing_patient',
        authMethod: 'google_email_only',
        patientId: selectedPatient?.patientId || '',
        email: activeEmailMeta.editableEmail,
        password: '',
        resetPasswordIfExists: Boolean(activeEmailMeta.editableEmail),
        fullNameHint: selectedPatient?.patientName || '',
      });
    } else {
      form.reset({
        mode: 'new_customer',
        fullName: '',
        email: '',
        phone: '',
        phoneCountryCode: USER_PROVISIONING_CONFIG.defaultCountryCode,
        country: USER_PROVISIONING_CONFIG.defaultCountryLabel,
        password: '',
      });
    }
  };

  const handlePatientSelect = (patient: SelectedPatient | null): void => {
    setSelectedPatient(patient);
    const meta = normalizeInitialEmail(patient?.email);
    form.setValue('patientId', patient?.patientId || '', { shouldValidate: true });
    form.setValue('fullNameHint', patient?.patientName || '');
    form.setValue('email', meta.editableEmail, { shouldValidate: Boolean(meta.editableEmail) });
    form.setValue('resetPasswordIfExists', Boolean(meta.editableEmail));
  };

  const handleGeneratePassword = (): void => {
    const pwd = generateStrongPortalPassword({
      email: watchedEmail,
      name: typeof watchedFullName === 'string' ? watchedFullName : selectedPatient?.patientName,
    });
    form.setValue('password', pwd, { shouldValidate: true, shouldDirty: true });
    setShowPassword(true);
  };

  const onSubmit = (values: ProvisionPortalAccountInput): void => {
    setServerError(null);
    setEmailConflict(null);
    startTransition(async () => {
      const res = await provisionPortalAccountAction(values);
      if (!res.success || !res.data) {
        setServerError(res.error || 'فشل في توفير حساب البوابة');
        if (res.conflict) {
          setEmailConflict(res.conflict);
        }
        return;
      }
      onProvisioned?.(res.data);
      setReceipt({ result: res.data, password: values.password || '' });
    });
  };

  if (!open) return null;

  return (
    <Dialog.Root open={open} onOpenChange={handleClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/45 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content
          dir={locale === 'en' ? 'ltr' : 'rtl'}
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-[24px] shadow-2xl z-50 border border-slate-200 ring-1 ring-[#C59B48]/25"
        >
          <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-4 text-white flex items-center justify-between">
            <div>
              <Dialog.Title className="text-base font-extrabold flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#E7C67A]" />
                <span>{copy.provisionPortalDialog.title}</span>
              </Dialog.Title>
              <Dialog.Description className="text-xs text-emerald-100/85 mt-0.5">
                {copy.provisionPortalDialog.subtitle}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={copy.provisionPortalDialog.cancelBtn}
                className="p-1.5 rounded-lg text-emerald-100 hover:bg-white/15 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="h-[2px] w-full bg-gradient-to-l from-[#C59B48] via-[#E7C67A]/60 to-transparent" />

          <div className="p-6">
            {receipt ? (
              receipt.result.actionTaken === 'email_linked' ? (
                <div className="space-y-4 text-center py-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-[#1C3B2B]">
                      {copy.provisionPortalDialog.successEmailLinkedTitle}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {copy.provisionPortalDialog.successEmailLinkedSubtitle}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-[#F9F8F6] px-4 py-3 font-mono text-sm font-bold text-[#1C3B2B]" dir="ltr">
                    {receipt.result.email}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    Patient: {receipt.result.patientId || '-'} | Customer: {receipt.result.customerId || '-'}
                  </div>
                  <Button
                    type="button"
                    onClick={() => handleClose(false)}
                    className="w-full bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold"
                  >
                    {copy.provisionPortalDialog.doneBtn}
                  </Button>
                </div>
              ) : (
                <CredentialsReceiptCard
                  title={
                    receipt.result.actionTaken === 'password_reset'
                      ? copy.provisionPortalDialog.successResetTitle
                      : copy.provisionPortalDialog.successCreatedTitle
                  }
                  subtitle={copy.provisionPortalDialog.successSubtitle}
                  email={receipt.result.email}
                  password={receipt.password}
                  extraLine={
                    receipt.result.patientId
                      ? `Patient: ${receipt.result.patientId} | Customer: ${receipt.result.customerId || '-'}`
                      : `Customer: ${receipt.result.customerId || '-'}`
                  }
                  copyLabel={copy.provisionPortalDialog.copyCredentialsBtn}
                  copiedLabel={copy.provisionPortalDialog.copiedCredentialsBtn}
                  doneLabel={copy.provisionPortalDialog.doneBtn}
                  onDone={() => handleClose(false)}
                />
              )
            ) : (
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                {serverError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{serverError}</span>
                    </div>
                    {emailConflict &&
                      (emailConflict.kind === 'orphan_customer' ||
                        emailConflict.kind === 'other_patient') &&
                      onRequestMerge && (
                        <button
                          type="button"
                          onClick={() => {
                            handleClose(false);
                            onRequestMerge(emailConflict);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold transition cursor-pointer"
                        >
                          <GitMerge className="w-3.5 h-3.5 text-[#E7C67A]" />
                          <span>{copy.provisionPortalDialog.conflictMergeCta}</span>
                        </button>
                      )}
                  </div>
                )}

                {!isLockedToPatient && (
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F9F8F6] border border-slate-200">
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('existing_patient')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                        activeMode === 'existing_patient'
                          ? 'bg-[#1C3B2B] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-[#1C3B2B]'
                      }`}
                    >
                      {copy.provisionPortalDialog.modeExistingPatient}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('new_customer')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                        activeMode === 'new_customer'
                          ? 'bg-[#1C3B2B] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-[#1C3B2B]'
                      }`}
                    >
                      {copy.provisionPortalDialog.modeNewCustomer}
                    </button>
                  </div>
                )}

                {activeMode === 'existing_patient' ? (
                  <div className="space-y-3">
                    {isLockedToPatient && selectedPatient ? (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-bold text-[#1C3B2B] flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          {copy.provisionPortalDialog.selectedPatientBanner(
                            selectedPatient.patientName,
                            selectedPatient.patientId
                          )}
                        </span>
                      </div>
                    ) : (
                      <PatientSearchCombobox
                        selectedPatient={selectedPatient}
                        onSelect={handlePatientSelect}
                        label={copy.provisionPortalDialog.searchPatientLabel}
                        required
                        allowCreate={false}
                        size="sm"
                        error={
                          form.formState.errors && 'patientId' in form.formState.errors
                            ? (form.formState.errors.patientId?.message as string | undefined)
                            : undefined
                        }
                      />
                    )}

                    {activeEmailMeta.isSynthetic && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] font-semibold text-amber-900 flex items-start gap-2">
                        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>{copy.provisionPortalDialog.syntheticEmailHint}</span>
                      </div>
                    )}

                    {isFamilyDependent && (
                      <div className="rounded-xl border border-sky-200 bg-sky-50/80 px-3 py-2 text-[11px] font-semibold text-sky-900 flex items-start gap-2">
                        <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                        <span>{copy.provisionPortalDialog.familyAccountWarning}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#1C3B2B]">
                        {copy.provisionPortalDialog.fullNameLabel} <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        {...form.register('fullName')}
                        placeholder={copy.provisionPortalDialog.fullNamePlaceholder}
                        className="w-full text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                      />
                      {'fullName' in form.formState.errors && form.formState.errors.fullName && (
                        <p className="text-[11px] font-semibold text-rose-600">
                          {form.formState.errors.fullName.message as string}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                      <Controller
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <PhoneNumberField
                            id="portal-customer-phone-input"
                            label={copy.provisionPortalDialog.phoneLabel}
                            value={(field.value as string) || ''}
                            countryCode={
                              (watchedPhoneCountry as string) || USER_PROVISIONING_CONFIG.defaultCountryCode
                            }
                            onChange={(cleaned, iso2) => {
                              field.onChange(cleaned);
                              form.setValue('phoneCountryCode', iso2);
                            }}
                            onBlur={field.onBlur}
                            error={
                              'phone' in form.formState.errors
                                ? (form.formState.errors.phone?.message as string | undefined)
                                : undefined
                            }
                            locale={locale}
                          />
                        )}
                      />

                      <div className="space-y-1.5">
                        <label className="block text-[13px] font-bold text-[#1C3B2B]">
                          {copy.provisionPortalDialog.countryLabel}
                        </label>
                        <select
                          {...form.register('country')}
                          className="w-full h-[42px] text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white px-3 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                        >
                          {AUTH_CONFIG.countries.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.flag} {locale === 'en' ? c.labelEn : c.labelAr}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {activeMode === 'existing_patient' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F9F8F6] border border-slate-200">
                      <button
                        type="button"
                        onClick={() => form.setValue('authMethod', 'google_email_only')}
                        className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                          isGoogleEmailOnly
                            ? 'bg-emerald-700 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-[#1C3B2B]'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{copy.provisionPortalDialog.authMethodGoogleOnly}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => form.setValue('authMethod', 'email_password')}
                        className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                          !isGoogleEmailOnly
                            ? 'bg-[#1C3B2B] text-white shadow-2xs'
                            : 'text-slate-600 hover:text-[#1C3B2B]'
                        }`}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{copy.provisionPortalDialog.authMethodEmailPassword}</span>
                      </button>
                    </div>
                    {isGoogleEmailOnly && (
                      <p className="text-[11px] text-[#56685E] bg-emerald-50/60 border border-emerald-200/70 rounded-xl px-3 py-2">
                        {copy.provisionPortalDialog.googleOnlyHint}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#1C3B2B]">
                    {copy.provisionPortalDialog.emailLabel} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    {...form.register('email')}
                    placeholder={copy.provisionPortalDialog.emailPlaceholder}
                    className="w-full text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white px-3 py-2.5 font-mono focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                  />
                  {form.formState.errors.email && (
                    <p className="text-[11px] font-semibold text-rose-600">
                      {form.formState.errors.email.message}
                    </p>
                  )}
                </div>

                {!isGoogleEmailOnly && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-[#1C3B2B]">
                        {copy.provisionPortalDialog.passwordLabel} <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleGeneratePassword}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1C3B2B] hover:text-[#C59B48] transition cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#C59B48]" />
                        <span>{copy.provisionPortalDialog.generatePasswordBtn}</span>
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        {...form.register('password')}
                        placeholder={copy.provisionPortalDialog.passwordPlaceholder}
                        className="w-full text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white px-3 py-2.5 pe-9 font-mono focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 end-2.5 flex items-center text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {form.formState.errors.password && (
                      <p className="text-[11px] font-semibold text-rose-600">
                        {form.formState.errors.password.message}
                      </p>
                    )}
                    <PasswordStrengthMeter
                      password={watchedPassword || ''}
                      email={watchedEmail}
                      name={typeof watchedFullName === 'string' ? watchedFullName : undefined}
                      locale={locale}
                    />
                  </div>
                )}

                {activeMode === 'existing_patient' && !isGoogleEmailOnly && (
                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      {...form.register('resetPasswordIfExists')}
                      className="mt-0.5 rounded border-slate-300 text-[#1C3B2B] focus:ring-[#1C3B2B]"
                    />
                    <span className="space-y-0.5 text-xs">
                      <span className="block font-bold text-[#1C3B2B]">
                        {copy.provisionPortalDialog.resetIfExistsLabel}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {copy.provisionPortalDialog.resetIfExistsHint}
                      </span>
                    </span>
                  </label>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleClose(false)}
                    disabled={isPending}
                    className="text-xs"
                  >
                    {copy.provisionPortalDialog.cancelBtn}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold gap-1.5"
                  >
                    {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {isPending
                        ? copy.provisionPortalDialog.submittingBtn
                        : copy.provisionPortalDialog.submitBtn}
                    </span>
                  </Button>
                </div>
              </form>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
