'use client';

import React from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { AdminPatientEditErrorCode } from '@/modules/patients/domain/admin-patient-edit.types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface PatientEditDialogShellProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly subtitle: string;
  readonly icon: React.ReactElement;
  readonly locale: AdminUiLocale;
  readonly isSubmitting: boolean;
  readonly isDirty: boolean;
  readonly errorMessage: string | null;
  readonly errorCode: AdminPatientEditErrorCode | null;
  readonly onReloadLatest: () => void;
  readonly onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  readonly maxWidthClass?: string;
  readonly children: React.ReactNode;
}

/**
 * Triggers PatientProfileWorkspace background refresh after a successful mutation.
 */
export function dispatchPatientProfileRefreshEvent(patientId: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(PATIENT_PROFILE_CONFIG.events.refreshRequested, {
      detail: { patientId },
    })
  );
}

/**
 * Shared light-theme Nutrishift clinical edit dialog shell with forest-green header,
 * ochre divider, conflict reload CTA, and dirty-aware Save button.
 */
export function PatientEditDialogShell({
  open,
  onOpenChange,
  title,
  subtitle,
  icon,
  locale,
  isSubmitting,
  isDirty,
  errorMessage,
  errorCode,
  onReloadLatest,
  onSubmit,
  maxWidthClass = 'max-w-2xl',
  children,
}: PatientEditDialogShellProps): React.ReactElement {
  const editCopy = getPatientProfileCopy(locale).dossier.edit;
  const dir = locale === 'en' ? 'ltr' : 'rtl';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        className={`${maxWidthClass} p-0 overflow-hidden bg-white border border-slate-200/90 ring-1 ring-[#C59B48]/25 rounded-[24px] shadow-2xl gap-0`}
      >
        <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-5 text-white">
          <DialogHeader className="text-start sm:text-start space-y-1">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-[#C59B48]/40 text-[#E7C67A] flex items-center justify-center shrink-0">
                {icon}
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-black text-white leading-snug">
                  {title}
                </DialogTitle>
                <DialogDescription className="text-xs text-emerald-100/85 mt-0.5">
                  {subtitle}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="h-[2px] w-full bg-gradient-to-l from-[#C59B48]/80 via-[#E7C67A]/50 to-transparent" />

        <form onSubmit={onSubmit} noValidate className="flex flex-col max-h-[calc(90dvh-105px)]">
          <div className="overflow-y-auto px-6 py-5 space-y-4">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-xs text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-semibold leading-relaxed">{errorMessage}</span>
                </div>
                {errorCode === 'CONFLICT' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onReloadLatest}
                    className="bg-white border-rose-300 text-rose-900 hover:bg-rose-100 text-xs font-bold shrink-0 gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{editCopy.refreshAndRetry}</span>
                  </Button>
                )}
              </div>
            )}

            {children}
          </div>

          <DialogFooter className="px-6 py-4 bg-[#F9F8F6] border-t border-slate-200/80 flex items-center justify-end gap-2.5 sm:space-x-0">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
              className="h-10 px-4 rounded-xl border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
            >
              {editCopy.cancelButton}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !isDirty}
              className="h-10 px-5 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold shadow-xs gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSubmitting ? editCopy.savingButton : editCopy.saveButton}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
