'use client';

import React from 'react';
import { CalendarDays, Clock, Link2Off, Stethoscope } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { formatDateDDMMYYYY } from '@/lib/formatters/date';
import { formatTime12h } from '@/lib/formatters/time';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import type { LinkedAppointmentSummary } from './assessment-view-helpers';

export interface AssessmentAppointmentBadgeProps {
  readonly appointmentId: string | null;
  readonly linkedAppointment: LinkedAppointmentSummary | null;
  readonly locale?: AdminUiLocale;
  readonly variant?: 'strip' | 'compact';
}

/**
 * Displays the patient's linked appointment metadata for an assessment submission.
 */
export function AssessmentAppointmentBadge({
  appointmentId,
  linkedAppointment,
  locale = 'ar',
  variant = 'strip',
}: AssessmentAppointmentBadgeProps): React.ReactElement {
  const copy = locale === 'en' ? assessmentsCopyEn.appointment : assessmentsCopyAr.appointment;
  const statuses = getPatientProfileCopy(locale).appointments.statuses;

  if (!appointmentId) {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-2.5 py-1 text-[11px] text-slate-500',
          variant === 'strip' && 'w-full sm:w-auto'
        )}
      >
        <Link2Off className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span>{copy.unlinkedLabel}</span>
      </div>
    );
  }

  if (!linkedAppointment) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 font-mono">
        <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span>{copy.missingDetailsLabel(appointmentId)}</span>
      </div>
    );
  }

  const stylesMap = PATIENT_PROFILE_CONFIG.appointmentStatusStyles as Readonly<Record<string, string>>;
  const toneClass = stylesMap[linkedAppointment.status] ?? PATIENT_PROFILE_CONFIG.defaultBadgeStyle;
  const statusLabel = statuses[linkedAppointment.status] ?? linkedAppointment.status;
  const formattedDate = linkedAppointment.date ? formatDateDDMMYYYY(linkedAppointment.date) : null;
  const formattedTime = linkedAppointment.time
    ? formatTime12h(linkedAppointment.time, { locale })
    : null;

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/45 text-xs',
        variant === 'compact' ? 'px-2.5 py-1.5' : 'px-3 py-2'
      )}
    >
      <span className="inline-flex items-center gap-1 font-bold text-[#1C3B2B]">
        <CalendarDays className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
        <span>{copy.linkedTitle}:</span>
      </span>

      <span className="font-mono text-[11px] font-extrabold text-slate-800 bg-white px-1.5 py-0.5 rounded border border-emerald-200/80">
        {linkedAppointment.id}
      </span>

      {formattedDate && (
        <span className="font-mono text-[11px] font-semibold text-slate-700">
          {formattedDate}
        </span>
      )}

      {formattedTime && (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
          <Clock className="w-3 h-3 shrink-0" />
          <span>{formattedTime}</span>
        </span>
      )}

      <span className="text-[11px] font-semibold text-slate-700">
        • {linkedAppointment.appointmentType || copy.defaultType}
      </span>

      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
        <Stethoscope className="w-3 h-3 text-emerald-700 shrink-0" />
        <span>{linkedAppointment.practitionerName || copy.defaultPractitioner}</span>
      </span>

      <Badge variant="outline" className={cn('text-[10px] font-bold px-2 py-0', toneClass)}>
        {statusLabel}
      </Badge>
    </div>
  );
}
