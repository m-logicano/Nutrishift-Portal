'use client';

import React, { useTransition, useState } from 'react';
import { updateAppointmentStatusAction } from '@/actions/admin';
import { Loader2, Clock, AlertCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { isArabicLocale } from '@/lib/formatters/time';
import { AppointmentStatusBadge } from './AppointmentStatusBadge';

export interface AppointmentStatusBtnProps {
  appointmentId: string;
  currentStatus: string;
  onStatusChange?: (newStatus: string) => void;
  onError?: (error: string) => void;
  /** Render read-only status badge when no reception check-in action is available (e.g. dashboard overview). */
  showStatusBadge?: boolean;
}

const CHECK_IN_ELIGIBLE_STATUSES = new Set(['Scheduled', 'Open']);

/**
 * Reception check-in button whose transition scope ends at `Checked In` (`تسجيل الحضور`).
 * Queue progression (`إدخال للكشف` / `إنهاء الكشف`) is handled exclusively in `/admin/queue`.
 */
export function AppointmentStatusBtn({
  appointmentId,
  currentStatus,
  onStatusChange,
  onError,
  showStatusBadge = true,
}: AppointmentStatusBtnProps) {
  const { locale } = useSafeLocale();
  const copy = (isArabicLocale(locale) ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en)
    .statusAction;

  const [isPending, startTransition] = useTransition();
  const [localStatus, setLocalStatus] = useState(currentStatus);
  const [prevCurrentStatus, setPrevCurrentStatus] = useState(currentStatus);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (currentStatus !== prevCurrentStatus) {
    setPrevCurrentStatus(currentStatus);
    setLocalStatus(currentStatus);
    setErrorMessage(null);
  }

  const isCheckInEligible = CHECK_IN_ELIGIBLE_STATUSES.has(localStatus);

  const handleCheckIn = () => {
    const previousStatus = localStatus;
    setErrorMessage(null);
    setLocalStatus('Checked In');
    onStatusChange?.('Checked In');

    startTransition(async () => {
      try {
        const res = await updateAppointmentStatusAction(
          appointmentId,
          'Checked In',
          undefined,
          previousStatus
        );
        if (!res.success) {
          const errorText = res.error || copy.updateFailedError;
          setLocalStatus(previousStatus);
          onStatusChange?.(previousStatus);
          setErrorMessage(errorText);
          onError?.(errorText);
        }
      } catch (err) {
        const errorText = err instanceof Error ? err.message : copy.updateFailedError;
        setLocalStatus(previousStatus);
        onStatusChange?.(previousStatus);
        setErrorMessage(errorText);
        onError?.(errorText);
      }
    });
  };

  if (!isCheckInEligible && !showStatusBadge && !errorMessage) {
    return null;
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      {isCheckInEligible ? (
        <Button
          variant="default"
          size="sm"
          disabled={isPending}
          onClick={handleCheckIn}
          className="gap-2 text-xs h-9 px-3.5 rounded-xl font-semibold shadow-xs transition-all cursor-pointer"
          title={copy.checkInTitle}
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5" />}
          <span>{copy.checkInBtn}</span>
        </Button>
      ) : (
        showStatusBadge && <AppointmentStatusBadge status={localStatus} showIcon />
      )}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg mt-0.5 max-w-[240px] shadow-2xs animate-in fade-in slide-in-from-top-1"
        >
          <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          <span className="truncate" title={errorMessage}>
            {errorMessage}
          </span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 hover:text-rose-800 ml-auto cursor-pointer shrink-0"
            title={copy.dismissErrorTitle}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
