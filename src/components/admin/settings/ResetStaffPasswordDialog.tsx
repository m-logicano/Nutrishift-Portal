'use client';

import React, { useMemo, useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Eye, EyeOff, Key, Loader2, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PasswordStrengthMeter } from '@/components/portal/auth/PasswordStrengthMeter';
import { generateStrongPortalPassword } from '@/lib/auth/password-generator';
import { getStaffManagementCopy, type StaffCopyLocale } from '@/copy/staff-management';
import {
  buildResetStaffPasswordSchema,
  type ResetStaffPasswordInput,
} from '@/modules/auth/domain/staff-user-schemas';
import { resetStaffPasswordAction } from '@/modules/auth/application/staff-roles.action';

export interface ResetPasswordTargetUser {
  readonly userId: string;
  readonly email: string;
  readonly fullName: string;
}

export interface ResetStaffPasswordDialogProps<
  TUser extends ResetPasswordTargetUser = ResetPasswordTargetUser,
> {
  readonly member: TUser | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly onResetSuccess: (member: TUser) => void;
  readonly onSubmitReset?: (input: ResetStaffPasswordInput) => Promise<{ success: boolean; error?: string }>;
  readonly title?: string;
  readonly subtitle?: (name: string, email: string) => string;
  readonly locale?: StaffCopyLocale;
}

function ResetPasswordForm<TUser extends ResetPasswordTargetUser>({
  member,
  onOpenChange,
  onResetSuccess,
  onSubmitReset,
  locale = 'ar',
}: {
  readonly member: TUser;
  readonly onOpenChange: (open: boolean) => void;
  readonly onResetSuccess: (member: TUser) => void;
  readonly onSubmitReset?: (input: ResetStaffPasswordInput) => Promise<{ success: boolean; error?: string }>;
  readonly locale: StaffCopyLocale;
}) {
  const copy = getStaffManagementCopy(locale);
  const schema = useMemo(() => buildResetStaffPasswordSchema(locale), [locale]);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<ResetStaffPasswordInput>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      userId: member.userId,
      newPassword: '',
    },
  });

  const watchedPassword = useWatch({ control: form.control, name: 'newPassword' });

  const handleGenerate = (): void => {
    const pwd = generateStrongPortalPassword({
      email: member.email,
      name: member.fullName,
    });
    form.setValue('newPassword', pwd, { shouldValidate: true });
    setShowPassword(true);
  };

  const onSubmit = (values: ResetStaffPasswordInput): void => {
    setServerError(null);
    startTransition(async () => {
      const submitFn = onSubmitReset ?? resetStaffPasswordAction;
      const res = await submitFn(values);
      if (!res.success) {
        setServerError(res.error || 'فشل في تحديث كلمة المرور');
        return;
      }
      onResetSuccess(member);
      onOpenChange(false);
    });
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4" noValidate>
      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-[#1C3B2B]">
            {copy.resetPasswordDialog.passwordLabel}
          </label>
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1C3B2B] hover:text-[#C59B48] transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C59B48]" />
            <span>{copy.resetPasswordDialog.generatePasswordBtn}</span>
          </button>
        </div>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            dir="ltr"
            {...form.register('newPassword')}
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
        {form.formState.errors.newPassword && (
          <p className="text-[11px] font-semibold text-rose-600">
            {form.formState.errors.newPassword.message}
          </p>
        )}
        <PasswordStrengthMeter
          password={watchedPassword || ''}
          email={member.email}
          name={member.fullName}
          locale={locale}
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={isPending}
          className="text-xs"
        >
          {copy.resetPasswordDialog.cancelBtn}
        </Button>
        <Button
          type="submit"
          disabled={isPending}
          className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold gap-1.5"
        >
          {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{isPending ? copy.resetPasswordDialog.savingBtn : copy.resetPasswordDialog.saveBtn}</span>
        </Button>
      </div>
    </form>
  );
}

export function ResetStaffPasswordDialog<
  TUser extends ResetPasswordTargetUser = ResetPasswordTargetUser,
>({
  member,
  onOpenChange,
  onResetSuccess,
  onSubmitReset,
  title,
  subtitle,
  locale = 'ar',
}: ResetStaffPasswordDialogProps<TUser>): React.ReactElement | null {
  const copy = getStaffManagementCopy(locale);
  if (!member) return null;

  const dialogTitle = title || copy.resetPasswordDialog.title;
  const dialogSubtitle = (subtitle || copy.resetPasswordDialog.subtitle)(
    member.fullName,
    member.email
  );

  return (
    <Dialog.Root open={Boolean(member)} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/45 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content
          dir={locale === 'en' ? 'ltr' : 'rtl'}
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[95vw] max-w-md bg-white rounded-[24px] shadow-2xl z-50 border border-slate-200 ring-1 ring-[#C59B48]/25 overflow-hidden"
        >
          <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-4 text-white flex items-center justify-between">
            <div>
              <Dialog.Title className="text-base font-extrabold flex items-center gap-2">
                <Key className="w-5 h-5 text-[#E7C67A]" />
                <span>{dialogTitle}</span>
              </Dialog.Title>
              <Dialog.Description className="text-xs text-emerald-100/85 mt-0.5">
                {dialogSubtitle}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={copy.resetPasswordDialog.cancelBtn}
                className="p-1.5 rounded-lg text-emerald-100 hover:bg-white/15 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="h-[2px] w-full bg-gradient-to-l from-[#C59B48] via-[#E7C67A]/60 to-transparent" />

          <ResetPasswordForm
            key={member.userId}
            member={member}
            onOpenChange={onOpenChange}
            onResetSuccess={onResetSuccess}
            onSubmitReset={onSubmitReset}
            locale={locale}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
