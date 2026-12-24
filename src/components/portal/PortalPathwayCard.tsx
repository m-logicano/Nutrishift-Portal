'use client';

import React from 'react';
import {
  Activity,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  Scale,
  Video,
  AlertTriangle,
} from 'lucide-react';
import { PORTAL_PATHWAY_COPY_AR } from '@/copy/portal-pathway.ar';
import { PORTAL_PATHWAY_COPY_EN } from '@/copy/portal-pathway.en';
import { formatTime12h } from '@/lib/formatters/time';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import type { Appointment } from '@/modules/appointments/types';
import type { PortalAppointmentPathwayState } from '@/modules/appointments/domain/portal-appointment-pathway';

interface PortalPathwayCardProps {
  pathway: PortalAppointmentPathwayState;
  locale?: 'ar' | 'en';
  onOpenMeasurementModal?: () => void;
  onBookNew?: () => void;
  onReschedule?: (apt: Appointment) => void;
}

const STAGE_BADGE_STYLES = {
  in_session: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  upcoming: 'bg-amber-50 text-amber-800 border-amber-200',
  missed_no_show: 'bg-rose-50 text-rose-800 border-rose-200',
  no_upcoming: 'bg-slate-100 text-slate-700 border-slate-200',
} as const;

export function PortalPathwayCard({
  pathway,
  locale = 'ar',
  onOpenMeasurementModal,
  onBookNew,
  onReschedule,
}: PortalPathwayCardProps) {
  const isEn = locale === 'en';
  const copy = isEn ? PORTAL_PATHWAY_COPY_EN : PORTAL_PATHWAY_COPY_AR;
  const activeApt = pathway.activeAppointment;

  let badgeText: string = copy.stages[pathway.stage].badge;
  let titleText = '';
  let subtitleText = '';

  if (pathway.stage === 'in_session' && activeApt) {
    titleText = copy.stages.in_session.title;
    subtitleText = copy.stages.in_session.subtitleWithDoctor(
      activeApt.practitionerName,
      formatDateDDMMYYYY(activeApt.appointmentDate),
      formatTime12h(activeApt.appointmentTime, { locale })
    );
  } else if (pathway.stage === 'upcoming' && activeApt) {
    const days = Math.max(1, pathway.daysUntilAppointment ?? 1);
    titleText = copy.stages.upcoming.titleWithDays(days);
    subtitleText = copy.stages.upcoming.subtitleWithDoctor(
      activeApt.practitionerName,
      formatDateDDMMYYYY(activeApt.appointmentDate),
      formatTime12h(activeApt.appointmentTime, { locale })
    );
  } else if (pathway.stage === 'missed_no_show') {
    badgeText = copy.stages.missed_no_show.badge;
    titleText = copy.stages.missed_no_show.title;
    subtitleText = copy.stages.missed_no_show.subtitle;
  } else {
    badgeText = copy.stages.no_upcoming.badge;
    titleText = copy.stages.no_upcoming.title;
    subtitleText = copy.stages.no_upcoming.subtitle;
  }

  return (
    <div
      data-testid="portal-appointment-pathway-card"
      data-pathway-stage={pathway.stage}
      dir={isEn ? 'ltr' : 'rtl'}
      className="p-5 rounded-2xl bg-[#F9F8F6] border border-[#E6EAE7] space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-[#56685E] flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-[#C59B48]" />
              {copy.sectionEyebrow}
            </span>
            <span
              className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${STAGE_BADGE_STYLES[pathway.stage]}`}
            >
              {badgeText}
            </span>
            {pathway.stage === 'in_session' && activeApt?.queueToken && (
              <span className="px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-[#C59B48]/15 text-[#8A6D2F] border border-[#C59B48]/30">
                {copy.actions.queueToken(activeApt.queueToken)}
              </span>
            )}
          </div>
          <h4 className="text-base font-extrabold text-[#1C3B2B] m-0">{titleText}</h4>
          <p className="text-xs text-[#56685E] m-0 leading-relaxed">{subtitleText}</p>
        </div>
      </div>

      {/* Vitals Readiness Check */}
      <div className="p-3.5 rounded-xl bg-white border border-[#E6EAE7] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold">
          {pathway.vitals.hasFreshVitals && pathway.vitals.latestWeight !== null ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-emerald-800">
                {pathway.vitals.isLoggedToday
                  ? copy.vitalsCheck.loggedTodayLabel(pathway.vitals.latestWeight)
                  : copy.vitalsCheck.loggedLabel(
                      pathway.vitals.latestWeight,
                      pathway.vitals.latestDate
                        ? formatDateDDMMYYYY(pathway.vitals.latestDate)
                        : ''
                    )}
              </span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-amber-900">{copy.vitalsCheck.missingLabel}</span>
            </>
          )}
        </div>

        {onOpenMeasurementModal && (
          <button
            type="button"
            data-testid="pathway-log-vitals-btn"
            onClick={onOpenMeasurementModal}
            className={
              pathway.vitals.needsVitals
                ? 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C59B48] hover:bg-[#b58b3a] text-[#12251B] text-xs font-extrabold shadow-xs transition-colors cursor-pointer'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F9F8F6] hover:bg-[#E6EAE7] text-[#1C3B2B] border border-[#D3DBD5] text-xs font-bold transition-colors cursor-pointer'
            }
          >
            <Scale className="w-3.5 h-3.5" />
            <span>
              {pathway.vitals.needsVitals
                ? copy.vitalsCheck.logNowBtn
                : copy.vitalsCheck.updateBtn}
            </span>
          </button>
        )}
      </div>

      {/* Needed Stage Operations */}
      {(pathway.canJoinSession ||
        pathway.needsAssessment ||
        pathway.stage === 'missed_no_show' ||
        pathway.stage === 'no_upcoming') && (
        <div className="flex flex-wrap items-center gap-2.5">
          {pathway.canJoinSession && activeApt?.googleMeetLink && (
            <a
              href={activeApt.googleMeetLink}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="pathway-join-session-link"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold shadow-xs transition-colors"
              style={{ textDecoration: 'none' }}
            >
              <Video className="w-3.5 h-3.5" />
              <span>{copy.actions.joinSession}</span>
            </a>
          )}

          {pathway.needsAssessment && pathway.assessmentUrl && (
            <a
              href={pathway.assessmentUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="pathway-assessment-link"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs transition-colors"
              style={{ textDecoration: 'none' }}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>{copy.actions.completeAssessment}</span>
            </a>
          )}

          {pathway.stage === 'missed_no_show' && pathway.missedAppointment && onReschedule && (
            <button
              type="button"
              data-testid="pathway-reschedule-missed-btn"
              onClick={() => onReschedule(pathway.missedAppointment!)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C59B48] hover:bg-[#b58b3a] text-[#12251B] text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{copy.actions.rescheduleMissed}</span>
            </button>
          )}

          {pathway.stage === 'no_upcoming' && onBookNew && (
            <button
              type="button"
              data-testid="pathway-book-new-btn"
              onClick={onBookNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>{copy.actions.bookAppointment}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
