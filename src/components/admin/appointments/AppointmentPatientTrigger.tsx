'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import type { AdminUiLocale } from '@/config/locale';
import { PatientHoverPreview } from '../PatientHoverPreview';
import { PatientProfileLink } from '../PatientProfileLink';
import { APPOINTMENT_BILLING_UI_COPY } from '@/config/appointment-billing-ui';

export interface AppointmentPatientTriggerProps {
  readonly patientId?: string | null;
  readonly patientName?: string | null;
  readonly appointmentId?: string | null;
  readonly patientPhone?: string | null;
  readonly patientEmail?: string | null;
  /**
   * When provided (e.g. top-level directory, calendar, or queue board), clicking opens
   * the PatientQuickCardModal for this patient + appointment.
   * When omitted (e.g. inside modals or confirmation dialogs), clicking navigates to the
   * full patient profile via `PatientProfileLink` (always with `PatientHoverPreview`).
   */
  readonly onOpenQuickCard?: (patientId: string, appointmentId: string) => void;
  readonly locale?: AdminUiLocale;
  readonly className?: string;
}

/**
 * Canonical clickable patient name widget for all appointment rows, cards, and modals.
 * Guarantees hover contact preview and consistent click-to-inspect behavior everywhere.
 */
export function AppointmentPatientTrigger({
  patientId,
  patientName,
  appointmentId,
  patientPhone,
  patientEmail,
  onOpenQuickCard,
  locale = 'ar',
  className,
}: AppointmentPatientTriggerProps): React.ReactElement {
  const trimmedPatientId = patientId?.trim() ?? '';
  const displayName = patientName?.trim() || trimmedPatientId || '—';

  if (onOpenQuickCard && trimmedPatientId && appointmentId) {
    const copy = APPOINTMENT_BILLING_UI_COPY[locale];
    return (
      <PatientHoverPreview
        patientId={trimmedPatientId}
        patientName={displayName}
        patientPhone={patientPhone}
        patientEmail={patientEmail}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenQuickCard(trimmedPatientId, appointmentId);
          }}
          className={cn(
            'hover:text-emerald-700 hover:underline cursor-pointer transition-colors focus:outline-none focus:ring-1 focus:ring-emerald-500 rounded text-right',
            className
          )}
          aria-label={copy.openQuickCardAria(displayName)}
        >
          {displayName}
        </button>
      </PatientHoverPreview>
    );
  }

  return (
    <PatientProfileLink
      patientId={trimmedPatientId}
      patientName={displayName}
      patientPhone={patientPhone}
      patientEmail={patientEmail}
      className={className}
    />
  );
}
