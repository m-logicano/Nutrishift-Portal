import { PORTAL_PATHWAY_CONFIG } from '@/config/portal-pathway';
import { getClinicToday } from '@/lib/timezone';
import type { Appointment } from '@/modules/appointments/types';

export interface PathwayVitalInput {
  date: string;
  weight: number;
}

export interface PathwayPendingAssessmentInput {
  appointmentId: string;
  assessmentUrl: string;
  submittedAssessmentId?: string | null;
}

export type PortalPathwayStage =
  | 'in_session'
  | 'upcoming'
  | 'missed_no_show'
  | 'no_upcoming';

export interface PortalVitalsReadiness {
  hasFreshVitals: boolean;
  isLoggedToday: boolean;
  needsVitals: boolean;
  latestWeight: number | null;
  latestDate: string | null;
}

export interface PortalAppointmentPathwayState {
  stage: PortalPathwayStage;
  activeAppointment: Appointment | null;
  missedAppointment: Appointment | null;
  daysUntilAppointment: number | null;
  vitals: PortalVitalsReadiness;
  needsAssessment: boolean;
  assessmentUrl: string | null;
  canJoinSession: boolean;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

function extractIsoDate(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const candidate = raw.trim().slice(0, 10);
  return ISO_DATE_RE.test(candidate) ? candidate : null;
}

function diffCalendarDays(fromIso: string, toIso: string): number | null {
  if (!ISO_DATE_RE.test(fromIso) || !ISO_DATE_RE.test(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return null;
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

function isActiveStatus(status: Appointment['status']): boolean {
  return (PORTAL_PATHWAY_CONFIG.ACTIVE_APPOINTMENT_STATUSES as readonly string[]).includes(
    status
  );
}

function resolveVitalsReadiness(
  vitalSigns: readonly PathwayVitalInput[],
  today: string
): PortalVitalsReadiness {
  let latest: { date: string; weight: number } | null = null;

  for (const record of vitalSigns) {
    const isoDate = extractIsoDate(record.date);
    if (!isoDate) continue;
    if (!latest || isoDate > latest.date) {
      latest = { date: isoDate, weight: record.weight };
    }
  }

  if (!latest) {
    return {
      hasFreshVitals: false,
      isLoggedToday: false,
      needsVitals: true,
      latestWeight: null,
      latestDate: null,
    };
  }

  const daysSince = diffCalendarDays(latest.date, today);
  const isLoggedToday = daysSince === 0;
  const hasFreshVitals =
    daysSince !== null &&
    daysSince >= 0 &&
    daysSince <= PORTAL_PATHWAY_CONFIG.VITAL_FRESHNESS_DAYS;

  return {
    hasFreshVitals,
    isLoggedToday,
    needsVitals: !hasFreshVitals,
    latestWeight: latest.weight,
    latestDate: latest.date,
  };
}

function compareAppointmentsChronologically(a: Appointment, b: Appointment): number {
  const dateCompare = a.appointmentDate.localeCompare(b.appointmentDate);
  if (dateCompare !== 0) return dateCompare;
  return a.appointmentTime.localeCompare(b.appointmentTime);
}

/**
 * Detects the patient's current position in the appointment pathway and which
 * operations (join session, complete assessment, log vitals, book/reschedule) are needed.
 */
export function detectPortalAppointmentPathway(params: {
  appointments: readonly Appointment[];
  vitalSigns: readonly PathwayVitalInput[];
  pendingAssessment?: PathwayPendingAssessmentInput | null;
  today?: string;
}): PortalAppointmentPathwayState {
  const today = params.today ?? getClinicToday();
  const vitals = resolveVitalsReadiness(params.vitalSigns, today);

  const checkedIn = params.appointments
    .filter((a) => a.status === 'Checked In')
    .sort(compareAppointmentsChronologically);

  const scheduledTodayOrFuture = params.appointments
    .filter((a) => {
      if (!isActiveStatus(a.status) || a.status === 'Checked In') return false;
      const aptDate = extractIsoDate(a.appointmentDate);
      return aptDate !== null && aptDate >= today;
    })
    .sort(compareAppointmentsChronologically);

  const activeAppointment =
    checkedIn[0] ??
    scheduledTodayOrFuture.find((a) => extractIsoDate(a.appointmentDate) === today) ??
    scheduledTodayOrFuture[0] ??
    null;

  if (activeAppointment) {
    const aptDate = extractIsoDate(activeAppointment.appointmentDate);
    const daysUntil = aptDate ? diffCalendarDays(today, aptDate) : null;
    const isInSession =
      activeAppointment.status === 'Checked In' ||
      (daysUntil !== null && daysUntil <= 0);

    const matchingPending =
      params.pendingAssessment &&
      params.pendingAssessment.appointmentId === activeAppointment.id
        ? params.pendingAssessment
        : null;

    const assessmentSubmitted = Boolean(matchingPending?.submittedAssessmentId);
    const assessmentUrl =
      !assessmentSubmitted
        ? activeAppointment.assessmentUrl ?? matchingPending?.assessmentUrl ?? null
        : null;

    return {
      stage: isInSession ? 'in_session' : 'upcoming',
      activeAppointment,
      missedAppointment: null,
      daysUntilAppointment: isInSession ? 0 : daysUntil,
      vitals,
      needsAssessment: Boolean(assessmentUrl),
      assessmentUrl,
      canJoinSession: Boolean(activeAppointment.googleMeetLink),
    };
  }

  const noShowAppointments = params.appointments
    .filter((a) => a.status === 'No-Show')
    .sort((a, b) => compareAppointmentsChronologically(b, a));

  if (noShowAppointments.length > 0) {
    return {
      stage: 'missed_no_show',
      activeAppointment: null,
      missedAppointment: noShowAppointments[0],
      daysUntilAppointment: null,
      vitals,
      needsAssessment: false,
      assessmentUrl: null,
      canJoinSession: false,
    };
  }

  const openPendingUrl =
    params.pendingAssessment && !params.pendingAssessment.submittedAssessmentId
      ? params.pendingAssessment.assessmentUrl
      : null;

  return {
    stage: 'no_upcoming',
    activeAppointment: null,
    missedAppointment: null,
    daysUntilAppointment: null,
    vitals,
    needsAssessment: Boolean(openPendingUrl),
    assessmentUrl: openPendingUrl,
    canJoinSession: false,
  };
}
