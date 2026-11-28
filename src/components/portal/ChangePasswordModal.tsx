'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PasswordStrengthMeter } from '@/components/portal/auth/PasswordStrengthMeter';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { cn } from '@/lib/utils';
import { getPortalProfileCopy } from '@/copy/portal-profile';
import {
  createChangePortalPasswordSchema,
  type ChangePortalPasswordInput,
} from '@/modules/patients/domain/portal-profile.types';
import { changePortalPasswordAction } from '@/actions/portal-profile';

export interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  email: string;
  fullName: string;
}

/**
 * Authenticated password change modal with live strength meter and light clinical styling.
 */
export function ChangePasswordModal({
  isOpen,
  onClose,
  email,
  fullName,
}: ChangePasswordModalProps) {
  const { locale, config } = useSafeLocale();
  const activeLang: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const copy = getPortalProfileCopy(activeLang).passwordModal;

  const schema = useMemo(
    () => createChangePortalPasswordSchema(activeLang, { email, name: fullName }),
    [activeLang, email, fullName]
  );

  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePortalPasswordInput>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const watchedNewPassword = useWatch({ control, name: 'newPassword' }) || '';

  useEffect(() => {
    if (!isOpen) return;
    reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
  }, [isOpen, reset]);

  const handleClose = () => {
    setServerError(null);
    setSuccessMessage(null);
    onClose();
  };

  const onValidSubmit = async (data: ChangePortalPasswordInput) => {
    setServerError(null);
    setSuccessMessage(null);
    try {
      const result = await changePortalPasswordAction(data, activeLang);
      if (result.success) {
        setSuccessMessage(result.message || copy.successMessage);
        reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
        return;
      }

      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          setError(field as keyof ChangePortalPasswordInput, { type: 'server', message });
        }
      }
      setServerError(result.error || copy.validation.genericError);
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : copy.validation.unexpectedError);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        dir={config.dir}
        className={cn(
          'max-w-lg max-h-[92vh] overflow-y-auto p-0 gap-0 border-0 bg-white text-[#1C3B2B] rounded-[24px]',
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
            <KeyRound className="w-3 h-3" aria-hidden="true" />
            <span>{copy.badge}</span>
          </div>
          <DialogTitle className="relative text-xl font-extrabold text-white tracking-tight">
            {copy.title}
          </DialogTitle>
          <DialogDescription className="relative text-emerald-100/85 text-xs sm:text-sm leading-relaxed">
            {copy.description}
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

        <form onSubmit={handleSubmit(onValidSubmit)} noValidate className="p-6 space-y-4 text-start bg-white">
          <div className="rounded-xl bg-[#F9F8F6] border border-[#C59B48]/30 px-3.5 py-2.5 text-[11.5px] font-medium text-[#56685E] leading-relaxed">
            {copy.oauthNotice}
          </div>

          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" aria-hidden="true" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Current Password */}
          <div className="space-y-1.5">
            <label htmlFor="pw-current" className="block text-[13px] font-bold text-[#1C3B2B]">
              {copy.currentPasswordLabel} <span className="text-rose-500">*</span>
            </label>
            <div className="relative flex items-center">
              <Lock className="pointer-events-none absolute start-3.5 w-4 h-4 text-[#56685E]/70" aria-hidden="true" />
              <input
                id="pw-current"
                type={showCurrent ? 'text' : 'password'}
                disabled={isSubmitting}
                placeholder={copy.currentPasswordPlaceholder}
                aria-invalid={Boolean(errors.currentPassword)}
                {...register('currentPassword')}
                className="w-full h-11 rounded-xl border border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 ps-10 pe-10 text-sm font-medium text-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={showCurrent ? copy.hidePasswordAria : copy.showPasswordAria}
                className="absolute end-3 text-[#56685E] hover:text-[#1C3B2B] cursor-pointer"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.currentPassword?.message && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {errors.currentPassword.message}
              </p>
            )}
          </div>

          {/* New Password */}
          <div className="space-y-1.5">
            <label htmlFor="pw-new" className="block text-[13px] font-bold text-[#1C3B2B]">
              {copy.newPasswordLabel} <span className="text-rose-500">*</span>
            </label>
            <div className="relative flex items-center">
              <KeyRound className="pointer-events-none absolute start-3.5 w-4 h-4 text-[#56685E]/70" aria-hidden="true" />
              <input
                id="pw-new"
                type={showNew ? 'text' : 'password'}
                disabled={isSubmitting}
                placeholder={copy.newPasswordPlaceholder}
                aria-invalid={Boolean(errors.newPassword)}
                {...register('newPassword')}
                className="w-full h-11 rounded-xl border border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 ps-10 pe-10 text-sm font-medium text-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? copy.hidePasswordAria : copy.showPasswordAria}
                className="absolute end-3 text-[#56685E] hover:text-[#1C3B2B] cursor-pointer"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.newPassword?.message && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {errors.newPassword.message}
              </p>
            )}
            <PasswordStrengthMeter
              password={watchedNewPassword}
              email={email}
              name={fullName}
              locale={activeLang}
            />
          </div>

          {/* Confirm Password */}
          <div className="space-y-1.5">
            <label htmlFor="pw-confirm" className="block text-[13px] font-bold text-[#1C3B2B]">
              {copy.confirmPasswordLabel} <span className="text-rose-500">*</span>
            </label>
            <input
              id="pw-confirm"
              type={showNew ? 'text' : 'password'}
              disabled={isSubmitting}
              placeholder={copy.confirmPasswordPlaceholder}
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
              className="w-full h-11 rounded-xl border border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 px-3.5 text-sm font-medium text-slate-900 focus:outline-none"
            />
            {errors.confirmPassword?.message && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition cursor-pointer"
            >
              {copy.cancelCta}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              data-testid="change-password-submit-btn"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] disabled:opacity-60 text-white text-sm font-extrabold transition shadow-md cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{isSubmitting ? copy.submittingCta : copy.submitCta}</span>
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
