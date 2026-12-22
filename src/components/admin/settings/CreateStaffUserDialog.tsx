'use client';

import React, { useMemo, useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PhoneNumberField } from '@/components/forms/PhoneNumberField';
import { PasswordStrengthMeter } from '@/components/portal/auth/PasswordStrengthMeter';
import { generateStrongPortalPassword } from '@/lib/auth/password-generator';
import { isStaffRoleId, STAFF_ROLE_IDS } from '@/config/permissions';
import { USER_PROVISIONING_CONFIG } from '@/config/staff-management';
import { ROLE_LABELS } from '@/copy/settings';
import { getStaffManagementCopy, type StaffCopyLocale } from '@/copy/staff-management';
import type { RolePoliciesRegistry } from '@/modules/auth/domain/permissions.types';
import type { PractitionerSummary, StaffUserItem } from '@/modules/auth/domain/staff-directory.types';
import {
  buildCreateStaffUserSchema,
  PRACTITIONER_MODES,
  type CreateStaffUserInput,
  type PractitionerMode,
} from '@/modules/auth/domain/staff-user-schemas';
import { createStaffUserAction } from '@/modules/auth/application/staff-roles.action';
import { CredentialsReceiptCard } from './CredentialsReceiptCard';

export interface CreateStaffUserDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onCreated: (staff: StaffUserItem) => void;
  readonly rolePolicies: RolePoliciesRegistry;
  readonly unlinkedPractitioners: PractitionerSummary[];
  readonly actorRoleId?: string;
  readonly locale?: StaffCopyLocale;
}

export function CreateStaffUserDialog({
  open,
  onOpenChange,
  onCreated,
  rolePolicies,
  unlinkedPractitioners,
  actorRoleId,
  locale = 'ar',
}: CreateStaffUserDialogProps): React.ReactElement | null {
  const copy = getStaffManagementCopy(locale);
  const schema = useMemo(() => buildCreateStaffUserSchema(locale), [locale]);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [createdReceipt, setCreatedReceipt] = useState<{
    email: string;
    password: string;
    practitionerId: string | null;
  } | null>(null);

  const form = useForm<CreateStaffUserInput>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      phoneCountryCode: USER_PROVISIONING_CONFIG.defaultCountryCode,
      password: '',
      roleId: 'receptionist',
      practitionerMode: 'none',
      existingPractitionerName: '',
      practitionerName: '',
      department: '',
    },
  });

  const watchedEmail = useWatch({ control: form.control, name: 'email' });
  const watchedFullName = useWatch({ control: form.control, name: 'fullName' });
  const watchedPassword = useWatch({ control: form.control, name: 'password' });
  const watchedRoleId = useWatch({ control: form.control, name: 'roleId' });
  const watchedPractitionerMode = useWatch({ control: form.control, name: 'practitionerMode' });
  const watchedCountryCode = useWatch({ control: form.control, name: 'phoneCountryCode' });

  const actorIsSuperAdmin = actorRoleId === 'admin';

  const roleOptions = useMemo(() => {
    const keys = new Set<string>([...STAFF_ROLE_IDS, ...Object.keys(rolePolicies)]);
    return Array.from(keys)
      .filter((roleId) => actorIsSuperAdmin || roleId !== 'admin')
      .map((roleId) => ({
        roleId,
        title: rolePolicies[roleId]?.title || ROLE_LABELS[roleId]?.title || roleId,
      }));
  }, [rolePolicies, actorIsSuperAdmin]);

  const handleClose = (nextOpen: boolean): void => {
    if (!nextOpen) {
      setServerError(null);
      setCreatedReceipt(null);
      setShowPassword(false);
      form.reset();
    }
    onOpenChange(nextOpen);
  };

  const handleGeneratePassword = (): void => {
    const pwd = generateStrongPortalPassword({ email: watchedEmail, name: watchedFullName });
    form.setValue('password', pwd, { shouldValidate: true, shouldDirty: true });
    setShowPassword(true);
  };

  const handleRoleChange = (nextRole: string): void => {
    if (!isStaffRoleId(nextRole)) return;
    form.setValue('roleId', nextRole, { shouldValidate: true });
    if (nextRole === 'dietitian' && watchedPractitionerMode === 'none') {
      const nextMode: PractitionerMode = unlinkedPractitioners.length > 0 ? 'link_existing' : 'create_new';
      form.setValue('practitionerMode', nextMode);
      if (nextMode === 'create_new' && !form.getValues('practitionerName') && watchedFullName) {
        form.setValue('practitionerName', watchedFullName);
      }
    }
  };

  const onSubmit = (values: CreateStaffUserInput): void => {
    setServerError(null);
    startTransition(async () => {
      const res = await createStaffUserAction(values);
      if (!res.success || !res.data) {
        setServerError(res.error || 'فشل في إنشاء حساب الموظف');
        return;
      }
      onCreated(res.data);
      setCreatedReceipt({
        email: res.data.email,
        password: values.password,
        practitionerId: res.data.practitionerId ?? null,
      });
    });
  };

  if (!open) return null;

  return (
    <Dialog.Root open={open} onOpenChange={handleClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/45 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content
          dir={locale === 'en' ? 'ltr' : 'rtl'}
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[95vw] max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-[24px] shadow-2xl z-50 border border-slate-200 ring-1 ring-[#C59B48]/25"
        >
          <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-4 text-white flex items-center justify-between">
            <div>
              <Dialog.Title className="text-base font-extrabold flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#E7C67A]" />
                <span>{copy.createStaffDialog.title}</span>
              </Dialog.Title>
              <Dialog.Description className="text-xs text-emerald-100/85 mt-0.5">
                {copy.createStaffDialog.subtitle}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={copy.createStaffDialog.cancelBtn}
                className="p-1.5 rounded-lg text-emerald-100 hover:bg-white/15 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="h-[2px] w-full bg-gradient-to-l from-[#C59B48] via-[#E7C67A]/60 to-transparent" />

          <div className="p-6">
            {createdReceipt ? (
              <CredentialsReceiptCard
                title={copy.createStaffDialog.successTitle}
                subtitle={copy.createStaffDialog.successSubtitle}
                email={createdReceipt.email}
                password={createdReceipt.password}
                extraLine={
                  createdReceipt.practitionerId
                    ? `Healthcare Practitioner: ${createdReceipt.practitionerId}`
                    : undefined
                }
                copyLabel={copy.createStaffDialog.copyCredentialsBtn}
                copiedLabel={copy.createStaffDialog.copiedCredentialsBtn}
                doneLabel={copy.createStaffDialog.doneBtn}
                onDone={() => handleClose(false)}
              />
            ) : (
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                {serverError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{serverError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#1C3B2B]">
                      {copy.createStaffDialog.fullNameLabel} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      {...form.register('fullName')}
                      placeholder={copy.createStaffDialog.fullNamePlaceholder}
                      className="w-full text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                    />
                    {form.formState.errors.fullName && (
                      <p className="text-[11px] font-semibold text-rose-600">
                        {form.formState.errors.fullName.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#1C3B2B]">
                      {copy.createStaffDialog.emailLabel} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      {...form.register('email')}
                      placeholder={copy.createStaffDialog.emailPlaceholder}
                      className="w-full text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white px-3 py-2.5 font-mono focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                    />
                    {form.formState.errors.email && (
                      <p className="text-[11px] font-semibold text-rose-600">
                        {form.formState.errors.email.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                  <Controller
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <PhoneNumberField
                        id="staff-phone-input"
                        label={copy.createStaffDialog.phoneLabel}
                        value={field.value || ''}
                        countryCode={watchedCountryCode || USER_PROVISIONING_CONFIG.defaultCountryCode}
                        onChange={(cleaned, iso2) => {
                          field.onChange(cleaned);
                          form.setValue('phoneCountryCode', iso2);
                        }}
                        onBlur={field.onBlur}
                        error={form.formState.errors.phone?.message}
                        locale={locale}
                      />
                    )}
                  />

                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-bold text-[#1C3B2B]">
                      {copy.createStaffDialog.roleLabel} <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={watchedRoleId}
                      onChange={(e) => handleRoleChange(e.target.value)}
                      className="w-full h-[42px] text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white px-3 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                    >
                      {roleOptions.map((opt) => (
                        <option key={opt.roleId} value={opt.roleId}>
                          {opt.title}
                        </option>
                      ))}
                    </select>
                    {form.formState.errors.roleId && (
                      <p className="text-[11px] font-semibold text-rose-600">
                        {form.formState.errors.roleId.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#1C3B2B]">
                      {copy.createStaffDialog.passwordLabel} <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleGeneratePassword}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1C3B2B] hover:text-[#C59B48] transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C59B48]" />
                      <span>{copy.createStaffDialog.generatePasswordBtn}</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      {...form.register('password')}
                      placeholder={copy.createStaffDialog.passwordPlaceholder}
                      className="w-full text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white px-3 py-2.5 pe-9 font-mono focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? copy.createStaffDialog.hidePasswordAria
                          : copy.createStaffDialog.showPasswordAria
                      }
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
                    name={watchedFullName}
                    locale={locale}
                  />
                </div>

                {/* Healthcare Practitioner Linkage */}
                <div className="rounded-2xl border border-slate-200/90 bg-[#F9F8F6] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#1C3B2B]">
                    <Stethoscope className="w-4 h-4 text-[#C59B48]" />
                    <span>{copy.createStaffDialog.practitionerSectionTitle}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {PRACTITIONER_MODES.map((mode) => {
                      const label =
                        mode === 'none'
                          ? copy.createStaffDialog.practitionerModeNone
                          : mode === 'link_existing'
                          ? copy.createStaffDialog.practitionerModeLinkExisting
                          : copy.createStaffDialog.practitionerModeCreateNew;
                      const isActive = watchedPractitionerMode === mode;

                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            form.setValue('practitionerMode', mode, { shouldValidate: true });
                            if (mode === 'create_new' && !form.getValues('practitionerName') && watchedFullName) {
                              form.setValue('practitionerName', watchedFullName);
                            }
                          }}
                          className={`px-3 py-2 rounded-xl text-[11px] font-bold border text-center transition cursor-pointer ${
                            isActive
                              ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-2xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#C59B48]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {watchedPractitionerMode === 'link_existing' && (
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">
                        {copy.createStaffDialog.selectExistingPractitionerLabel}
                      </label>
                      {unlinkedPractitioners.length === 0 ? (
                        <p className="text-[11px] text-amber-700 font-semibold">
                          {copy.createStaffDialog.noUnlinkedPractitioners}
                        </p>
                      ) : (
                        <select
                          {...form.register('existingPractitionerName')}
                          className="w-full text-xs rounded-xl border border-slate-200 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                        >
                          <option value="">
                            {copy.createStaffDialog.selectExistingPractitionerPlaceholder}
                          </option>
                          {unlinkedPractitioners.map((prac) => (
                            <option key={prac.name} value={prac.name}>
                              {prac.practitionerName} ({prac.name})
                            </option>
                          ))}
                        </select>
                      )}
                      {form.formState.errors.existingPractitionerName && (
                        <p className="text-[11px] font-semibold text-rose-600">
                          {form.formState.errors.existingPractitionerName.message}
                        </p>
                      )}
                    </div>
                  )}

                  {watchedPractitionerMode === 'create_new' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">
                          {copy.createStaffDialog.practitionerNameLabel}
                        </label>
                        <input
                          type="text"
                          {...form.register('practitionerName')}
                          placeholder={copy.createStaffDialog.practitionerNamePlaceholder}
                          className="w-full text-xs rounded-xl border border-slate-200 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                        />
                        {form.formState.errors.practitionerName && (
                          <p className="text-[11px] font-semibold text-rose-600">
                            {form.formState.errors.practitionerName.message}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">
                          {copy.createStaffDialog.departmentLabel}
                        </label>
                        <input
                          type="text"
                          {...form.register('department')}
                          placeholder={copy.createStaffDialog.departmentPlaceholder}
                          className="w-full text-xs rounded-xl border border-slate-200 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleClose(false)}
                    disabled={isPending}
                    className="text-xs"
                  >
                    {copy.createStaffDialog.cancelBtn}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold gap-1.5"
                  >
                    {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {isPending ? copy.createStaffDialog.submittingBtn : copy.createStaffDialog.submitBtn}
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
