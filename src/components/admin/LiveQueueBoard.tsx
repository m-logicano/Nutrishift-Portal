'use client';

import React, { useState, useTransition, useMemo, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  Stethoscope,
  CheckCircle2,
  UserX,
  Users,
  RefreshCw,
  BellRing,
  ListOrdered,
  CalendarCheck2,
  Sparkles,
  X,
  RotateCcw,
  ArrowDownToLine,
  UserPlus,
  AlertCircle,
  AlertTriangle,
  LayoutGrid,
  Rows3,
  Ticket,
  Tv,
  Activity,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import * as Dialog from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';
import { getClinicToday } from '@/lib/timezone';
import { formatTime12h } from '@/lib/formatters/time';
import { updateAppointmentStatusAction, getAppointmentsListAction } from '@/actions/admin';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { PractitionerConfig, ClinicDefaults } from '@/modules/admin/clinic-settings.types';
import type { WorkingWindow } from '@/modules/appointments/domain/appointment.types';
import { mapShiftStatusToOperationalStatus } from '@/modules/appointments/domain/queue-telemetry-contracts';
import { QUEUE_CONFIG } from '@/config/queue';
import { PatientSearchCombobox, type SelectedPatient } from '@/components/admin/PatientSearchCombobox';
import { PatientQuickCardModal } from './PatientQuickCardModal';
import { DoctorDailyStatusHeader } from './DoctorDailyStatusHeader';
import { DoctorDutyTelemetryCard } from './queue/DoctorDutyTelemetryCard';
import { tvDisplayCopy } from '@/copy/tv-display';
import type { InvestigationClinicalAlertEvent } from '@/modules/investigations/domain/result.types';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { calculateShiftProgress, calculatePunctualityScore } from '@/modules/appointments/domain/doctor-duty-calculator';
import {
  computeDoctorShiftTelemetry,
  resolveActiveShiftWindow,
} from '@/modules/appointments/domain/doctor-shift-telemetry';
import { useClinicClock } from '@/hooks/useClinicClock';
import { QueuePatientCard } from './queue/QueuePatientCard';
import { QueueRowStripCard } from './queue/QueueRowStripCard';
import { QueueSplitTicketCard } from './queue/QueueSplitTicketCard';
import {
  batchComputeQueueTimings,
  computeQueueCardTiming,
  timeStringToMinutes,
  timestampToMinutes,
  type CompletedVisit,
} from '@/modules/appointments/domain/queue-card-timing';

export type QueueViewLayout = 'bento' | 'row' | 'ticket';
export const QUEUE_VIEW_STORAGE_KEY = 'nutrishift_queue_view_layout';

const subscribeLayout = (callback: () => void) => {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener('queue-layout-change', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('queue-layout-change', callback);
  };
};

const getLayoutSnapshot = (): QueueViewLayout => {
  if (typeof window === 'undefined') return 'bento';
  try {
    const saved = localStorage.getItem(QUEUE_VIEW_STORAGE_KEY) as QueueViewLayout | null;
    if (saved === 'bento' || saved === 'row' || saved === 'ticket') {
      return saved;
    }
  } catch {
    // Ignore localStorage errors
  }
  return 'bento';
};

const getLayoutServerSnapshot = (): QueueViewLayout => 'bento';

interface Props {
  initialAppointments: TodayAppointmentItem[];
  activePractitioners: PractitionerConfig[];
  defaults?: ClinicDefaults;
  loggedInPractitionerId?: string;
  practitionerSchedules?: Record<string, { schedStart: string | null; schedEnd: string | null }>;
  practitionerScheduleWindows?: Record<string, WorkingWindow[]>;
  scheduleErrors?: Record<string, string>;
  criticalInvestigationAlerts?: readonly InvestigationClinicalAlertEvent[];
}

// ─── Main Live Queue Board Component ──────────────────────────────────────────

export function LiveQueueBoard({
  initialAppointments,
  activePractitioners,
  defaults,
  loggedInPractitionerId,
  practitionerSchedules,
  practitionerScheduleWindows,
  scheduleErrors,
  criticalInvestigationAlerts = [],
}: Props) {
  const [appointments, setAppointments] = useState<TodayAppointmentItem[]>(() =>
    initialAppointments.filter((a) => a.modality !== 'Telehealth')
  );
  const [selectedPractitioner, setSelectedPractitioner] = useState<string>(
    loggedInPractitionerId || 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedQueuePatient, setSelectedQueuePatient] = useState<SelectedPatient | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'inExam' | 'waiting' | 'completed' | 'noShows' | null>('all');
  const [completedTab, setCompletedTab] = useState<'completed' | 'noShows' | 'cancelled'>('completed');
  const [waitingTab, setWaitingTab] = useState<'main' | 'reEntry'>('main');
  const [pendingAdmitAppt, setPendingAdmitAppt] = useState<TodayAppointmentItem | null>(null);
  const [isPending, startTransition] = useTransition();
  const [actionTarget, setActionTarget] = useState<string | null>(null);

  // Layout View Switcher state (Bento Grid, Longitudinal Rows, Split Tickets)
  const layoutMode = useSyncExternalStore(subscribeLayout, getLayoutSnapshot, getLayoutServerSnapshot);

  const handleLayoutChange = useCallback((mode: QueueViewLayout) => {
    try {
      localStorage.setItem(QUEUE_VIEW_STORAGE_KEY, mode);
      window.dispatchEvent(new Event('queue-layout-change'));
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  // Auto-lock practitioner view when loggedInPractitionerId is provided
  const [prevLoggedInId, setPrevLoggedInId] = useState(loggedInPractitionerId);
  if (loggedInPractitionerId !== prevLoggedInId) {
    setPrevLoggedInId(loggedInPractitionerId);
    if (loggedInPractitionerId) {
      setSelectedPractitioner(loggedInPractitionerId);
    }
  }

  // Late Arrival Resolution Modal state
  const [lateArrivalAppt, setLateArrivalAppt] = useState<TodayAppointmentItem | null>(null);
  // Quick Card Modal state
  const [quickCardPatient, setQuickCardPatient] = useState<{ patientId: string; appointmentId: string } | null>(null);
  const [actionErrorNotice, setActionErrorNotice] = useState<string | null>(null);

  // ── Refresh ────────────────────────────────────────────────────────────────
  const refresh = useCallback(() => {
    startTransition(async () => {
      const res = await getAppointmentsListAction({ date: getClinicToday() });
      if (res.success) {
        setAppointments(res.appointments.filter((a) => a.modality !== 'Telehealth'));
      } else if (res.error) {
        setActionErrorNotice(res.error);
      }
    });
  }, []);

  // ── Status Action (with optional queue position for late arrival) ────────────
  const act = useCallback(
    (
      id: string,
      newStatus: 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show' | 'Scheduled',
      positionInQueue?: number
    ) => {
      setActionTarget(id);
      setActionErrorNotice(null);
      const targetAppt = appointments.find((a) => a.id === id);
      const currentStatus = targetAppt?.status;

      startTransition(async () => {
        const res = await updateAppointmentStatusAction(id, newStatus, positionInQueue, currentStatus);
        if (res.success) {
          // Optimistic local update using authoritative server timestamps
          setAppointments((prev) =>
            prev.map((a) => {
              if (a.id !== id) return a;
              const nextClinicalStatus =
                res.updatedFields?.clinicalStatus !== undefined
                  ? res.updatedFields.clinicalStatus ?? undefined
                  : a.clinicalStatus;
              return {
                ...a,
                status: newStatus,
                ...(positionInQueue !== undefined ? { queueSequence: positionInQueue } : {}),
                ...(res.updatedFields?.checkInTimestamp !== undefined
                  ? { checkInTimestamp: res.updatedFields.checkInTimestamp }
                  : {}),
                ...(res.updatedFields?.examinationStartTime !== undefined
                  ? { examinationStartTime: res.updatedFields.examinationStartTime }
                  : {}),
                ...(res.updatedFields?.examinationEndTime !== undefined
                  ? { examinationEndTime: res.updatedFields.examinationEndTime }
                  : {}),
                clinicalStatus: nextClinicalStatus,
              };
            })
          );
        } else {
          setActionErrorNotice(res.error || 'فشل تحديث حالة الموعد في قائمة الانتظار.');
        }
        setActionTarget(null);
        setLateArrivalAppt(null);
      });
    },
    [appointments]
  );

  // ── Derived slices ──────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return appointments.filter((a) => {
      // Practitioner filter
      if (selectedPractitioner !== 'all') {
        if (
          a.practitionerId !== selectedPractitioner &&
          !a.practitionerName.includes(selectedPractitioner)
        ) {
          return false;
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesName = a.patientName.toLowerCase().includes(q);
        const matchesId = a.patientId.toLowerCase().includes(q);
        const matchesApptId = a.id.toLowerCase().includes(q);
        if (!matchesName && !matchesId && !matchesApptId) return false;
      }

      return true;
    });
  }, [appointments, selectedPractitioner, searchQuery]);

  const inExam = useMemo(() => filtered.filter((a) => a.status === 'In Examination'), [filtered]);

  const waiting = useMemo(
    () =>
      filtered
        .filter((a) => a.status === 'Checked In')
        .sort((a, b) => {
          // Primary sort: physical check-in arrival time (earlier checkInTimestamp = higher priority / served first)
          const aTs = a.checkInTimestamp || '';
          const bTs = b.checkInTimestamp || '';
          if (aTs && bTs) {
            const cmp = aTs.localeCompare(bTs);
            if (cmp !== 0) return cmp;
          } else if (aTs && !bTs) {
            return -1;
          } else if (!aTs && bTs) {
            return 1;
          }

          // Secondary sort: scheduled appointment time in numeric minutes (eliminates non-padded string comparison bug)
          const minA = timeStringToMinutes(a.appointmentTime);
          const minB = timeStringToMinutes(b.appointmentTime);
          if (minA !== minB) return minA - minB;

          // Fallback tie-breaker: booking sequence
          return (a.queueSequence ?? 999) - (b.queueSequence ?? 999);
        }),
    [filtered]
  );

  const initialWaiting = useMemo(
    () => waiting.filter((a) => a.clinicalStatus !== 'Returned'),
    [waiting]
  );

  const reEntryWaiting = useMemo(
    () => waiting.filter((a) => a.clinicalStatus === 'Returned'),
    [waiting]
  );

  const displayedWaiting = waitingTab === 'main' ? initialWaiting : reEntryWaiting;

  // Intercept admit to exam room if room already has active occupant(s)
  const handleRequestAdmit = useCallback(
    (appt: TodayAppointmentItem) => {
      if (inExam.length > 0) {
        setPendingAdmitAppt(appt);
      } else {
        act(appt.id, 'In Examination');
      }
    },
    [inExam.length, act]
  );

  const handleConfirmAdmit = useCallback(() => {
    if (pendingAdmitAppt) {
      act(pendingAdmitAppt.id, 'In Examination');
      setPendingAdmitAppt(null);
    }
  }, [pendingAdmitAppt, act]);

  // Return patient from examination room to waiting room
  const handleReturnToWaiting = useCallback(
    (id: string) => {
      setActionTarget(id);
      setActionErrorNotice(null);
      const targetAppt = appointments.find((a) => a.id === id);
      const currentStatus = targetAppt?.status;

      startTransition(async () => {
        const res = await updateAppointmentStatusAction(
          id,
          'Checked In',
          undefined,
          currentStatus,
          'Returned'
        );
        if (res.success) {
          setAppointments((prev) =>
            prev.map((a) => {
              if (a.id !== id) return a;
              return {
                ...a,
                status: 'Checked In',
                clinicalStatus: res.updatedFields?.clinicalStatus ?? 'Returned',
                ...(res.updatedFields?.examinationStartTime !== undefined
                  ? { examinationStartTime: res.updatedFields.examinationStartTime }
                  : {}),
              };
            })
          );
        } else {
          setActionErrorNotice(res.error || 'فشل إرجاع المريض إلى قائمة الانتظار.');
        }
        setActionTarget(null);
      });
    },
    [appointments]
  );

  const completed = useMemo(() => filtered.filter((a) => a.status === 'Closed'), [filtered]);
  const noShows = useMemo(() => filtered.filter((a) => a.status === 'No-Show'), [filtered]);
  const cancelled = useMemo(() => filtered.filter((a) => a.status === 'Cancelled'), [filtered]);

  const completedVisitsToday: CompletedVisit[] = useMemo(() => {
    return completed.map((a) => {
      const scheduledDuration =
        a.duration && a.duration > 0
          ? a.duration
          : (defaults?.defaultAppointmentDurationMinutes ?? 30);

      let actualDuration = scheduledDuration;
      if (a.examinationStartTime && a.examinationEndTime) {
        const startMin = timestampToMinutes(a.examinationStartTime);
        const endMin = timestampToMinutes(a.examinationEndTime);
        if (startMin !== null && endMin !== null && endMin > startMin) {
          actualDuration = endMin - startMin;
        }
      }

      return {
        id: a.id,
        scheduledDurationMinutes: scheduledDuration,
        actualDurationMinutes: actualDuration,
        completedAt: a.examinationEndTime ?? undefined,
      };
    });
  }, [completed, defaults?.defaultAppointmentDurationMinutes]);

  const totalToday = filtered.length;
  const remaining = waiting.length + inExam.length;

  const clock = useClinicClock(30_000);
  const nowMinutes = clock.nowMinutes;

  const todayDateFormatted = (() => {
    try {
      const todayStr = getClinicToday();
      const parts = todayStr.split('-').map(Number);
      const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(d);
    } catch {
      return '';
    }
  })();

  const allAvailablePractitioners = useMemo(() => {
    const list = [...activePractitioners];
    for (const appt of appointments) {
      if (appt.practitionerId && !list.some((p) => p.id === appt.practitionerId)) {
        list.push({
          id: appt.practitionerId,
          name: appt.practitionerName || appt.practitionerId,
          specialty: 'عيادة التغذية',
          active: true,
        });
      }
    }
    return list;
  }, [activePractitioners, appointments]);

  const currentPractitionerName = useMemo(() => {
    if (selectedPractitioner === 'all') return undefined;
    const found = allAvailablePractitioners.find((p) => p.id === selectedPractitioner);
    return found ? found.name : selectedPractitioner;
  }, [selectedPractitioner, allAvailablePractitioners]);

  const activeScheduleErrors = useMemo(() => {
    if (!scheduleErrors) return [];
    if (selectedPractitioner !== 'all') {
      const err = scheduleErrors[selectedPractitioner];
      return err ? [{ practitionerId: selectedPractitioner, message: err }] : [];
    }
    return Object.entries(scheduleErrors).map(([practitionerId, message]) => ({
      practitionerId,
      message,
    }));
  }, [scheduleErrors, selectedPractitioner]);

  const activeScheduleErrorSummary = useMemo(() => {
    if (activeScheduleErrors.length === 0) return undefined;
    return activeScheduleErrors.map((e) => e.message).join(' | ');
  }, [activeScheduleErrors]);

  const currentScheduleWindows = useMemo(() => {
    if (selectedPractitioner === 'all') return null;
    return practitionerScheduleWindows?.[selectedPractitioner] ?? null;
  }, [selectedPractitioner, practitionerScheduleWindows]);

  const currentScheduleBounds = useMemo(() => {
    if (selectedPractitioner !== 'all') {
      if (currentScheduleWindows && currentScheduleWindows.length > 0) {
        const resolved = resolveActiveShiftWindow(currentScheduleWindows, nowMinutes, filtered);
        return {
          schedStart: resolved.schedStart,
          schedEnd: resolved.schedEnd,
          activeWindowIndex: resolved.activeWindowIndex,
        };
      }
      return practitionerSchedules?.[selectedPractitioner] ?? { schedStart: null, schedEnd: null };
    }

    // When on 'all', resolve each practitioner's active shift window first to avoid dawn-evening collapse
    let earliestStart: string | null = null;
    let earliestStartMin = Number.POSITIVE_INFINITY;
    let latestEnd: string | null = null;
    let latestEndMin = -1;

    const considerBounds = (start: string | null, end: string | null) => {
      if (start) {
        const min = timeStringToMinutes(start);
        if (min < earliestStartMin) {
          earliestStartMin = min;
          earliestStart = start;
        }
      }
      if (end) {
        const endNorm = end === '00:00' ? 1440 : timeStringToMinutes(end);
        if (endNorm > latestEndMin) {
          latestEndMin = endNorm;
          latestEnd = end;
        }
      }
    };

    const windowKeys = new Set<string>();
    if (practitionerScheduleWindows) {
      for (const [docId, windows] of Object.entries(practitionerScheduleWindows)) {
        windowKeys.add(docId);
        if (!windows || windows.length === 0) continue;
        const docAppts = appointments.filter(
          (a) => a.practitionerId === docId || a.practitionerName.includes(docId)
        );
        const resolved = resolveActiveShiftWindow(windows, nowMinutes, docAppts);
        considerBounds(resolved.schedStart, resolved.schedEnd);
      }
    }

    if (practitionerSchedules) {
      for (const [docId, sched] of Object.entries(practitionerSchedules)) {
        if (windowKeys.has(docId)) continue;
        considerBounds(sched.schedStart, sched.schedEnd);
      }
    }

    if (earliestStart || latestEnd) {
      return { schedStart: earliestStart, schedEnd: latestEnd };
    }

    if (activeScheduleErrors.length > 0) {
      return { schedStart: null, schedEnd: null };
    }

    return {
      schedStart: defaults?.workingHoursStart || null,
      schedEnd: defaults?.workingHoursEnd || null,
    };
  }, [
    selectedPractitioner,
    currentScheduleWindows,
    practitionerScheduleWindows,
    practitionerSchedules,
    appointments,
    filtered,
    nowMinutes,
    activeScheduleErrors.length,
    defaults?.workingHoursStart,
    defaults?.workingHoursEnd,
  ]);

  const doctorShiftTelemetry = useMemo(() => {
    return computeDoctorShiftTelemetry({
      appointments,
      practitionerId: selectedPractitioner,
      practitionerName: currentPractitionerName,
      scheduleWindows: currentScheduleWindows,
      scheduleBounds: currentScheduleBounds,
      nowMinutes,
      defaultDurationMinutes: defaults?.defaultAppointmentDurationMinutes ?? 30,
    });
  }, [
    appointments,
    selectedPractitioner,
    currentPractitionerName,
    currentScheduleWindows,
    currentScheduleBounds,
    nowMinutes,
    defaults?.defaultAppointmentDurationMinutes,
  ]);

  const activeExamExpectedFinishMinutes = useMemo(() => {
    if (inExam.length === 0) return null;
    const first = inExam[0];
    const dur =
      first.duration && first.duration > 0
        ? first.duration
        : defaults?.defaultAppointmentDurationMinutes ?? 30;
    const examStartMin = first.examinationStartTime
      ? timestampToMinutes(first.examinationStartTime)
      : null;
    const startMin =
      examStartMin !== null
        ? examStartMin
        : Math.max(timeStringToMinutes(first.appointmentTime), nowMinutes);
    return startMin + dur;
  }, [inExam, defaults?.defaultAppointmentDurationMinutes, nowMinutes]);

  const hasMissingExamStartTime = useMemo(
    () => inExam.some((a) => !a.examinationStartTime),
    [inExam]
  );

  const waitingTimings = useMemo(() => {
    return batchComputeQueueTimings(waiting, {
      nowMinutes,
      defaultDurationMinutes: defaults?.defaultAppointmentDurationMinutes ?? 30,
      inExamExpectedFinishMinutes: activeExamExpectedFinishMinutes,
      doctorDelayMinutes: doctorShiftTelemetry.doctorDelayMinutes,
      queueWaitThresholds: defaults?.queueWaitThresholds,
      queueTimingSettings: defaults?.queueTimingSettings,
      completedVisitsToday,
    });
  }, [
    waiting,
    nowMinutes,
    defaults?.defaultAppointmentDurationMinutes,
    defaults?.queueWaitThresholds,
    defaults?.queueTimingSettings,
    activeExamExpectedFinishMinutes,
    doctorShiftTelemetry.doctorDelayMinutes,
    completedVisitsToday,
  ]);

  const inExamTimings = useMemo(() => {
    return batchComputeQueueTimings(inExam, {
      nowMinutes,
      defaultDurationMinutes: defaults?.defaultAppointmentDurationMinutes ?? 30,
      inExamExpectedFinishMinutes: null,
      doctorDelayMinutes: doctorShiftTelemetry.doctorDelayMinutes,
      queueWaitThresholds: defaults?.queueWaitThresholds,
      queueTimingSettings: defaults?.queueTimingSettings,
      completedVisitsToday,
    });
  }, [
    inExam,
    nowMinutes,
    defaults?.defaultAppointmentDurationMinutes,
    defaults?.queueWaitThresholds,
    defaults?.queueTimingSettings,
    doctorShiftTelemetry.doctorDelayMinutes,
    completedVisitsToday,
  ]);

  // Design B: Modular Clinical Telemetry Card mapping (No fake/hardcoded fallback data)
  const designBTelemetry = useMemo(() => {
    const isDelayed = doctorShiftTelemetry.doctorDelayMinutes > 0;
    const shiftStart = doctorShiftTelemetry.schedStartFormatted || '--';
    const shiftEnd = doctorShiftTelemetry.schedEndFormatted || '--';
    const progress = calculateShiftProgress(
      doctorShiftTelemetry.schedStartFormatted,
      doctorShiftTelemetry.schedEndFormatted,
      nowMinutes
    );

    const foundPractitioner = allAvailablePractitioners.find((p) => p.id === selectedPractitioner);
    const specialityArabic =
      selectedPractitioner === 'all'
        ? tvDisplayCopy.telemetry.allSpecialties
        : foundPractitioner?.specialty || '--';
    const roomNumber = selectedPractitioner !== 'all' ? selectedPractitioner : '--';

    const realPunctuality =
      doctorShiftTelemetry.schedStartFormatted && doctorShiftTelemetry.doctorArrivalTimeFormatted
        ? calculatePunctualityScore(
            doctorShiftTelemetry.schedStartFormatted,
            doctorShiftTelemetry.doctorArrivalTimeFormatted
          )
        : isDelayed
        ? Math.max(50, 100 - doctorShiftTelemetry.doctorDelayMinutes * 2)
        : 100;

    return {
      practitionerId: selectedPractitioner,
      practitionerName: doctorShiftTelemetry.practitionerName || '--',
      specialityArabic,
      roomNumber,
      status: mapShiftStatusToOperationalStatus(doctorShiftTelemetry.status, isDelayed),
      statusLabel: doctorShiftTelemetry.statusLabel,
      shiftStart,
      shiftEnd,
      actualClockIn: doctorShiftTelemetry.doctorArrivalTimeFormatted || '--',
      firstExamStartTime: doctorShiftTelemetry.firstExamStartTimeFormatted || '--',
      doctorDelayMinutes: doctorShiftTelemetry.doctorDelayMinutes,
      doctorDelayFormatted:
        doctorShiftTelemetry.doctorDelayFormatted ||
        (isDelayed
          ? `+${doctorShiftTelemetry.doctorDelayMinutes} ${QUEUE_CONFIG.labels.minuteAbbr} ${QUEUE_CONFIG.labels.delayedBy}`
          : doctorShiftTelemetry.doctorArrivalTimeFormatted
          ? 'في الموعد تماماً ✓'
          : '--'),
      elapsedShiftMinutes: progress.elapsedMinutes,
      totalShiftMinutes: progress.totalMinutes,
      progressPercentage: progress.progressPercentage,
      totalBookedCount: doctorShiftTelemetry.totalBooked,
      completedVisitsCount: completedVisitsToday.length,
      waitingQueueCount: waiting.length,
      remainingCount: doctorShiftTelemetry.remainingCount,
      punctualityPercentage: realPunctuality,
      avgConsultationMinutes: doctorShiftTelemetry.averageVisitDurationMinutes || 0,
      currentPatientInExam: doctorShiftTelemetry.currentPatientInExam,
      nextPatient: doctorShiftTelemetry.nextPatient,
      afterNextPatient: doctorShiftTelemetry.afterNextPatient,
    };
  }, [
    doctorShiftTelemetry,
    selectedPractitioner,
    allAvailablePractitioners,
    nowMinutes,
    completedVisitsToday.length,
    waiting.length,
  ]);

  const [useDesignBCard, setUseDesignBCard] = useState<boolean>(true);

  const handleFilterClick = (filter: 'all' | 'inExam' | 'waiting' | 'completed' | 'noShows') => {
    setActiveFilter((prev) => {
      const next = prev === filter ? null : filter;
      if (next === 'completed') setCompletedTab('completed');
      if (next === 'noShows') setCompletedTab('noShows');
      return next;
    });
  };

  const CardComponent =
    layoutMode === 'row'
      ? QueueRowStripCard
      : layoutMode === 'ticket'
      ? QueueSplitTicketCard
      : QueuePatientCard;

  const queueContainerClass =
    layoutMode === 'row'
      ? 'flex flex-col gap-2.5'
      : layoutMode === 'ticket'
      ? 'grid grid-cols-1 xl:grid-cols-2 gap-3'
      : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5';

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* ── 1. Doctor's Shift Status Header Cockpit (لوحة متابعة دوام الطبيب والطابور - Above Header) ── */}
      <div className="space-y-2.5">
        <div className="relative overflow-hidden rounded-2xl border border-teal-200/80 bg-gradient-to-l from-teal-50/70 via-white to-emerald-50/50 px-4 py-3 shadow-xs">
          <div className="absolute -left-8 -top-8 h-24 w-24 rounded-full bg-teal-500/10 blur-2xl pointer-events-none" />
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-teal-600 via-emerald-600 to-slate-800 text-white flex items-center justify-center shadow-2xs shrink-0 ring-3 ring-teal-50">
                <Activity className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                  لوحة متابعة دوام الطبيب والطابور
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[11px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>مباشر</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setUseDesignBCard((prev) => !prev)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-xs border',
                useDesignBCard
                  ? 'bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white border-teal-700/20'
                  : 'bg-white hover:bg-teal-50 text-teal-800 border-teal-300'
              )}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{useDesignBCard ? 'العرض الكلاسيكي' : 'عرض لوحة متابعة دوام الطبيب والطابور'}</span>
            </button>
          </div>
        </div>

        {useDesignBCard ? (
          <DoctorDutyTelemetryCard
            telemetry={designBTelemetry}
            dateText={todayDateFormatted}
            practitioners={allAvailablePractitioners}
            selectedPractitionerId={selectedPractitioner}
            onSelectPractitioner={setSelectedPractitioner}
            configurationError={activeScheduleErrorSummary}
          />
        ) : (
          <>
            <DoctorDailyStatusHeader telemetry={doctorShiftTelemetry} />
            {activeScheduleErrorSummary && (
              <div
                role="alert"
                className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-black">{QUEUE_CONFIG.labels.scheduleConfigAlertTitle}: </span>
                  <span>{activeScheduleErrorSummary}</span>
                </div>
              </div>
            )}
          </>
        )}

        {hasMissingExamStartTime && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50/90 px-3.5 py-2 text-xs font-semibold text-amber-950 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{QUEUE_CONFIG.labels.missingExamStartTimeNotice}</span>
          </div>
        )}

        {criticalInvestigationAlerts.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                تنبيهات فحوصات حرجة تحتاج مراجعة ({criticalInvestigationAlerts.length}):{' '}
                {criticalInvestigationAlerts
                  .map((a) => `${a.patientId} (${a.flaggedAnalyteNames.join(', ') || a.domain})`)
                  .join(' • ')}
              </span>
            </div>
            <Link
              href={INVESTIGATIONS_CONFIG.routes.queue}
              className="underline font-bold text-red-950"
            >
              مراجعة النتائج
            </Link>
          </div>
        )}
      </div>

      {/* ── 2. Executive Clinical Header (شاشة انتظار المرضى) ── */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-l from-amber-50/40 via-white to-slate-50/60 p-4 sm:p-5 shadow-xs">
        {/* Ambient background glows */}
        <div className="absolute -left-10 -top-10 h-32 w-32 rounded-full bg-amber-500/5 blur-2xl pointer-events-none" />
        <div className="absolute -right-10 -bottom-10 h-32 w-32 rounded-full bg-emerald-500/5 blur-2xl pointer-events-none" />

        {/* Title & Quick Controls Row */}
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-amber-500 via-amber-600 to-emerald-700 text-white flex items-center justify-center shadow-2xs shrink-0 ring-3 ring-amber-50">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                  <span>شاشة انتظار المرضى</span>
                </h1>

                {/* Fast Layout Switcher */}
                <div
                  className="inline-flex items-center gap-1 p-0.5 bg-slate-100/90 rounded-xl border border-slate-200/80 shadow-2xs"
                  role="group"
                  aria-label="تغيير نمط عرض كروت الانتظار"
                >
                  <button
                    type="button"
                    onClick={() => handleLayoutChange('bento')}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                      layoutMode === 'bento'
                        ? 'bg-white text-emerald-950 shadow-2xs ring-1 ring-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                    title="عرض كرت الشبكة (Bento Grid)"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="hidden sm:inline">شبكة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLayoutChange('row')}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                      layoutMode === 'row'
                        ? 'bg-white text-blue-950 shadow-2xs ring-1 ring-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                    title="عرض شريط طولي (Flight Board)"
                  >
                    <Rows3 className="w-3.5 h-3.5 text-blue-600" />
                    <span className="hidden sm:inline">شريط طولي</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLayoutChange('ticket')}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                      layoutMode === 'ticket'
                        ? 'bg-white text-amber-950 shadow-2xs ring-1 ring-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                    title="عرض تذكرة طبية مقسمة (Boarding Pass)"
                  >
                    <Ticket className="w-3.5 h-3.5 text-amber-600" />
                    <span className="hidden sm:inline">تذكرة</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions & Navigation */}
          <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
            <Button
              variant="outline"
              size="sm"
              asChild
              className="h-9 px-3 rounded-xl text-xs font-semibold text-slate-700 border-slate-200 bg-white hover:bg-slate-50 gap-1.5 shadow-2xs"
            >
              <Link href="/admin/appointments">
                <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>مكتب الاستقبال</span>
              </Link>
            </Button>

            <a
              href={`/display/queue?clinic=${encodeURIComponent(selectedPractitioner)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 flex items-center gap-1.5 shadow-2xs transition-colors"
              title="فتح شاشة التلفزيون لصالة الانتظار"
            >
              <Tv className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">شاشة التلفزيون</span>
            </a>

            <Button
              variant="outline"
              size="sm"
              onClick={refresh}
              disabled={isPending}
              className="h-9 px-3 rounded-xl text-xs font-bold text-slate-700 border-slate-200 bg-white hover:bg-slate-50 gap-1.5 shadow-2xs cursor-pointer"
              title="تحديث قائمة الانتظار"
            >
              <RefreshCw className={cn('w-3.5 h-3.5 text-emerald-600', isPending && 'animate-spin')} />
              <span>تحديث</span>
            </Button>
          </div>
        </div>
      </div>

      {/* ── Top Interactive KPI Cards Ribbon (5 Cards In One Row, Label & Number in Same Line) ── */}
      <div className="grid grid-cols-5 gap-2 sm:gap-2.5 md:gap-3 w-full">
        {/* KPI 1: Total Queue */}
        <button
          type="button"
          onClick={() => handleFilterClick('all')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeFilter === 'all'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-white to-white'
              : 'bg-white hover:bg-slate-50/90 border-slate-200/90 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
              <CalendarCheck2 className="w-3.5 h-3.5 text-slate-700" />
            </div>
            {activeFilter === 'all' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>نشط ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-semibold text-slate-400 bg-slate-100/80 px-1.5 py-0.2 rounded truncate">
                اليوم
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-slate-900 leading-none shrink-0">
              {totalToday}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-slate-700 truncate">
              {QUEUE_CONFIG.labels.kpiTotalTodayAppointments}
            </span>
          </div>
        </button>

        {/* KPI 2: In Exam Room */}
        <button
          type="button"
          onClick={() => handleFilterClick('inExam')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeFilter === 'inExam'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-emerald-50/20 to-white'
              : 'bg-emerald-50/40 hover:bg-emerald-50/70 border-emerald-200/80 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <Stethoscope className="w-3.5 h-3.5" />
            </div>
            {activeFilter === 'inExam' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>نشط ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-emerald-100/90 text-emerald-800 truncate">
                {inExam.length} بالداخل
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-emerald-950 leading-none shrink-0">
              {inExam.length}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-emerald-900 truncate">
              في الكشف الآن
            </span>
          </div>
        </button>

        {/* KPI 3: Waiting Count */}
        <button
          type="button"
          onClick={() => handleFilterClick('waiting')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeFilter === 'waiting'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-amber-50/20 to-white'
              : 'bg-amber-50/40 hover:bg-amber-50/70 border-amber-200/80 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <Users className="w-3.5 h-3.5" />
            </div>
            {activeFilter === 'waiting' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>نشط ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-100/90 text-amber-800 truncate">
                {waiting.length} منتظر
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-amber-950 leading-none shrink-0">
              {waiting.length}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-amber-900 truncate">
              عدد المنتظرين
            </span>
          </div>
        </button>

        {/* KPI 4: Completed Consultations */}
        <button
          type="button"
          onClick={() => handleFilterClick('completed')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeFilter === 'completed'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-blue-50/20 to-white'
              : 'bg-blue-50/40 hover:bg-blue-50/70 border-blue-200/80 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
            {activeFilter === 'completed' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>نشط ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-blue-100/90 text-blue-800 truncate">
                {Math.round((completed.length / (totalToday || 1)) * 100)}%
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-blue-950 leading-none shrink-0">
              {completed.length}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-blue-900 truncate">
              تم الكشف
            </span>
          </div>
        </button>

        {/* KPI 5: Absent / No-Show */}
        <button
          type="button"
          onClick={() => handleFilterClick('noShows')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeFilter === 'noShows'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-rose-50/20 to-white'
              : 'bg-rose-50/40 hover:bg-rose-50/70 border-rose-200/80 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <UserX className="w-3.5 h-3.5" />
            </div>
            {activeFilter === 'noShows' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>نشط ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-rose-100/90 text-rose-800 truncate">
                {noShows.length} حالة
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-rose-950 leading-none shrink-0">
              {noShows.length}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-rose-900 truncate">
              الغياب (لم يحضروا)
            </span>
          </div>
        </button>
      </div>

      {/* ── Compact Search & Filter Bar ── */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 relative z-30 overflow-visible">
        <div className="relative z-30 flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
          {/* Quick Search with Recent 5 Patients on Click */}
          <div className="relative z-30 flex-1 min-w-[220px]">
            <PatientSearchCombobox
              selectedPatient={selectedQueuePatient}
              onSelect={(p) => {
                setSelectedQueuePatient(p);
                setSearchQuery(p?.patientName || '');
              }}
              onQueryChange={(q) => {
                setSearchQuery(q);
                if (!q) setSelectedQueuePatient(null);
              }}
              onClear={() => {
                setSelectedQueuePatient(null);
                setSearchQuery('');
              }}
              hideLabel
              size="sm"
              placeholder="ابحث باسم المريض في قائمة الانتظار أو كود PAT..."
              showSelectedBadge={false}
              allowCreate={false}
            />
          </div>

          {/* Practitioner Filter */}
          {!loggedInPractitionerId && allAvailablePractitioners.length > 1 && (
            <div className="relative shrink-0 sm:w-48">
              <Stethoscope className="w-3.5 h-3.5 text-emerald-600 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedPractitioner}
                onChange={(e) => setSelectedPractitioner(e.target.value)}
                className="w-full h-9 pr-8 pl-3 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-white focus:bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-600 transition-all cursor-pointer appearance-none"
              >
                <option value="all">جميع الأطباء المناوبين</option>
                {allAvailablePractitioners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Reset & Remaining Counter */}
        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
          {(activeFilter !== null || searchQuery.trim() !== '' || (!loggedInPractitionerId && selectedPractitioner !== 'all')) && (
            <button
              type="button"
              onClick={() => {
                setActiveFilter(null);
                setSearchQuery('');
                setSelectedQueuePatient(null);
                if (!loggedInPractitionerId) {
                  setSelectedPractitioner('all');
                }
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200/60 transition-colors cursor-pointer"
              title="إعادة ضبط الفلاتر"
            >
              <RotateCcw className="w-3 h-3" />
              <span>إعادة ضبط</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-100/90 px-2.5 py-1 rounded-lg border border-slate-200/80">
            <ListOrdered className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>
              متبقٍ في الانتظار:{' '}
              <strong className="font-mono text-slate-900 font-bold">{remaining}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* ── Vertically Stacked Queue Sections (Below Each Other) ── */}
      <div className="flex flex-col gap-4 sm:gap-5 w-full">
        {/* ── Member 1: Currently In Exam (غرفة الكشف الطبي) ── */}
        <div
          className={cn(
            'rounded-2xl border bg-white shadow-xs overflow-hidden flex flex-col transition-all duration-200',
            activeFilter === 'inExam'
              ? 'border-emerald-400 ring-2 ring-emerald-300/60 shadow-md'
              : 'border-slate-200/90'
          )}
        >
          {/* Integrated Clinical Header Bar */}
          <div className="bg-gradient-to-l from-emerald-50/70 via-slate-50/50 to-white px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
              </span>
              <div className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                <Stethoscope className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
                في الكشف الطبي الآن
              </h2>
            </div>
            <Badge
              variant="outline"
              className="text-xs font-mono font-bold bg-emerald-100/80 text-emerald-900 border-emerald-300 shadow-2xs"
            >
              {inExam.length}
            </Badge>
          </div>

          {/* Cards Container */}
          <div className="p-3 sm:p-4 bg-slate-50/25 flex-1">
            {inExam.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 p-6 text-center flex flex-col items-center justify-center space-y-2">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-1">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <h3 className="text-xs font-bold text-slate-700">لا يوجد مريض مع الطبيب حالياً</h3>
                <p className="text-[11px] text-slate-400 max-w-[240px] mx-auto leading-relaxed">
                  اضغط على زر &quot;إدخال&quot; أمام المريض التالي في قائمة الانتظار أدناه.
                </p>
              </div>
            ) : (
              <div className={queueContainerClass}>
                {inExam.map((appt, idx) => {
                  const timing =
                    inExamTimings.get(appt.id) ||
                    computeQueueCardTiming({
                      appointment: appt,
                      rank: idx + 1,
                      nowMinutes,
                      defaultDurationMinutes: defaults?.defaultAppointmentDurationMinutes ?? 30,
                      inExamExpectedFinishMinutes: null,
                      previousProjectedFinishMinutes: null,
                      doctorDelayMinutes: doctorShiftTelemetry.doctorDelayMinutes,
                      thresholds: defaults?.queueWaitThresholds,
                      timingSettings: defaults?.queueTimingSettings,
                    });

                  return (
                    <CardComponent
                      key={appt.id}
                      appt={appt}
                      rank={idx + 1}
                      isFirst={false}
                      timing={timing}
                      onAdmit={() => handleRequestAdmit(appt)}
                      onFinish={(id) => act(id, 'Closed')}
                      onNoShow={(id) => act(id, 'No-Show')}
                      onReturnToWaiting={handleReturnToWaiting}
                      onPatientClick={(pid, aid) => setQuickCardPatient({ patientId: pid, appointmentId: aid })}
                      isPending={isPending}
                      actionTarget={actionTarget}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── Member 2: Waiting List (قائمة الانتظار - Customers Waiting List) ── */}
        <div
          className={cn(
            'rounded-2xl border bg-white shadow-xs overflow-hidden flex flex-col transition-all duration-200',
            activeFilter === 'waiting'
              ? 'border-amber-400 ring-2 ring-amber-300/60 shadow-md'
              : 'border-slate-200/90'
          )}
        >
          {/* Integrated Waiting Header Bar with Dual Sub-Tabs in the SAME Row */}
          <div className="bg-gradient-to-l from-amber-50/70 via-slate-50/50 to-white px-3 sm:px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
              <div className="w-6 h-6 rounded-md bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Users className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
                قائمة الانتظار
              </h2>
            </div>

            {/* Dual Sub-Tabs in the SAME header row (User Choice) */}
            <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 shadow-2xs">
              <button
                type="button"
                onClick={() => setWaitingTab('main')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                  waitingTab === 'main'
                    ? 'bg-white text-amber-950 shadow-2xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <span>{QUEUE_CONFIG.labels.tabMainWaiting}</span>
                <span
                  className={cn(
                    'text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full',
                    waitingTab === 'main'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-slate-200/70 text-slate-600'
                  )}
                >
                  {initialWaiting.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setWaitingTab('reEntry')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                  waitingTab === 'reEntry'
                    ? 'bg-white text-purple-950 shadow-2xs ring-1 ring-purple-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <RotateCcw className={cn('w-3 h-3', waitingTab === 'reEntry' ? 'text-purple-600' : 'text-slate-400')} />
                <span>{QUEUE_CONFIG.labels.tabReEntryWaiting}</span>
                <span
                  className={cn(
                    'text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full',
                    waitingTab === 'reEntry'
                      ? 'bg-purple-100 text-purple-900'
                      : 'bg-slate-200/70 text-slate-600'
                  )}
                >
                  {reEntryWaiting.length}
                </span>
              </button>
            </div>
          </div>

          {/* Cards Container */}
          <div className="p-3 sm:p-4 bg-slate-50/25 flex-1">
            {displayedWaiting.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 p-6 text-center flex flex-col items-center justify-center space-y-2">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-1">
                  {waitingTab === 'main' ? <Users className="w-5 h-5" /> : <RotateCcw className="w-5 h-5" />}
                </div>
                <h3 className="text-xs font-bold text-slate-700">
                  {waitingTab === 'main' ? QUEUE_CONFIG.labels.emptyMainWaitingTitle : QUEUE_CONFIG.labels.emptyReEntryWaitingTitle}
                </h3>
                <p className="text-[11px] text-slate-400 max-w-[280px] mx-auto leading-relaxed">
                  {waitingTab === 'main' ? QUEUE_CONFIG.labels.emptyMainWaitingDesc : QUEUE_CONFIG.labels.emptyReEntryWaitingDesc}
                </p>
              </div>
            ) : (
              <div className={queueContainerClass}>
                {displayedWaiting.map((appt, idx) => {
                  const timing =
                    waitingTimings.get(appt.id) ||
                    computeQueueCardTiming({
                      appointment: appt,
                      rank: idx + 1,
                      nowMinutes,
                      defaultDurationMinutes: defaults?.defaultAppointmentDurationMinutes ?? 30,
                      inExamExpectedFinishMinutes: activeExamExpectedFinishMinutes,
                      previousProjectedFinishMinutes: null,
                      doctorDelayMinutes: doctorShiftTelemetry.doctorDelayMinutes,
                      thresholds: defaults?.queueWaitThresholds,
                      timingSettings: defaults?.queueTimingSettings,
                    });

                  return (
                    <CardComponent
                      key={appt.id}
                      appt={appt}
                      rank={idx + 1}
                      isFirst={waitingTab === 'main' && idx === 0}
                      timing={timing}
                      onAdmit={() => handleRequestAdmit(appt)}
                      onFinish={(id) => act(id, 'Closed')}
                      onNoShow={(id) => act(id, 'No-Show')}
                      onReturnToWaiting={handleReturnToWaiting}
                      onPatientClick={(pid, aid) => setQuickCardPatient({ patientId: pid, appointmentId: aid })}
                      isPending={isPending}
                      actionTarget={actionTarget}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── Member 3: Archive (سجل الحالات اليوم: تم الكشف / الغياب) ── */}
        <div
          className={cn(
            'rounded-2xl border bg-white shadow-xs overflow-hidden flex flex-col transition-all duration-200',
            activeFilter === 'completed' || activeFilter === 'noShows'
              ? 'border-blue-400 ring-2 ring-blue-300/60 shadow-md'
              : 'border-slate-200/90'
          )}
        >
          {/* Integrated Sub-Tabs Header Bar */}
          <div className="bg-gradient-to-l from-slate-100/70 via-slate-50/50 to-white px-3 sm:px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/70 shadow-2xs">
              <button
                type="button"
                onClick={() => setCompletedTab('completed')}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                  completedTab === 'completed'
                    ? 'bg-white text-blue-900 shadow-2xs ring-1 ring-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <span>تم الكشف</span>
                <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-md bg-blue-100 text-blue-800">
                  {completed.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCompletedTab('noShows')}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                  completedTab === 'noShows'
                    ? 'bg-white text-rose-900 shadow-2xs ring-1 ring-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <span>لم يحضروا</span>
                <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-md bg-rose-100 text-rose-800">
                  {noShows.length}
                </span>
              </button>

              {cancelled.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompletedTab('cancelled')}
                  className={cn(
                    'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                    completedTab === 'cancelled'
                      ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  <span>ملغي</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-md bg-slate-200 text-slate-700">
                    {cancelled.length}
                  </span>
                </button>
              )}
            </div>

            <Badge variant="outline" className="text-[11px] font-medium text-slate-500 bg-white shadow-2xs">
              سجل اليوم
            </Badge>
          </div>

          {/* Cards Container */}
          <div className="p-3 sm:p-4 bg-slate-50/25 flex-1">
            {/* Tab 1: Completed Consultations */}
            {completedTab === 'completed' && (
              <>
                {completed.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 p-6 text-center flex flex-col items-center justify-center space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-1">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-700">لا توجد كشوفات مكتملة بعد</h3>
                    <p className="text-[11px] text-slate-400 max-w-[240px] mx-auto leading-relaxed">
                      عند إنهاء الكشف مع أي مريض ستظهر بياناته وسجل مغادرته هنا.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                    {completed.map((appt, idx) => (
                      <div
                        key={appt.id}
                        className="rounded-xl border border-blue-100 bg-white hover:bg-blue-50/40 p-2.5 flex items-center gap-2.5 transition-colors shadow-2xs"
                      >
                        <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-800 font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-blue-200">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => setQuickCardPatient({ patientId: appt.patientId, appointmentId: appt.id })}
                            className="font-bold text-xs text-slate-900 truncate text-right hover:text-emerald-700 hover:underline cursor-pointer transition-colors block w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 rounded"
                            aria-label={`عرض بطاقة المريض: ${appt.patientName}`}
                          >
                            {appt.patientName}
                          </button>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-500 font-mono">
                            <span>{appt.patientId}</span>
                            {appt.appointmentTime && <span>· {formatTime12h(appt.appointmentTime, { locale: 'ar' })}</span>}
                          </div>
                        </div>
                        <div className="w-6 h-6 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 shadow-2xs">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* Tab 2: Absent / No-Show with Late Arrival Re-entry flow */}
            {completedTab === 'noShows' && (
              <>
                {noShows.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 p-6 text-center flex flex-col items-center justify-center space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-1">
                      <UserX className="w-5 h-5" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-700">لا توجد حالات غياب</h3>
                    <p className="text-[11px] text-slate-400 max-w-[240px] mx-auto leading-relaxed">
                      سجل الحضور ممتاز اليوم، لم يتم تسجيل أي حالة غياب.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                    {noShows.map((appt, idx) => (
                      <div
                        key={appt.id}
                        className="group rounded-xl border border-rose-200 bg-white hover:bg-rose-50/30 p-2.5 flex items-center gap-2.5 transition-colors shadow-2xs"
                      >
                        <span className="w-8 h-8 rounded-lg bg-rose-50 text-rose-800 font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-rose-200">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => setQuickCardPatient({ patientId: appt.patientId, appointmentId: appt.id })}
                            className="font-bold text-xs text-slate-900 truncate text-right hover:text-emerald-700 hover:underline cursor-pointer transition-colors block w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 rounded"
                            aria-label={`عرض بطاقة المريض: ${appt.patientName}`}
                          >
                            {appt.patientName}
                          </button>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-500 font-mono">
                            <span>{appt.patientId}</span>
                            <span className="text-rose-600 font-bold">· لم يحضر</span>
                          </div>
                        </div>

                        {/* Trigger Late Arrival Re-entry Modal */}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setLateArrivalAppt(appt)}
                          disabled={isPending}
                          className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-amber-900 border-amber-300 bg-amber-50 hover:bg-amber-100 shrink-0 gap-1 cursor-pointer shadow-2xs"
                          title="حضر المريض متأخراً — خيارات إعادته لقائمة الانتظار"
                        >
                          <UserPlus className="w-3 h-3 text-amber-700" />
                          <span>حضر الآن</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* Tab 3: Cancelled Appointments */}
            {completedTab === 'cancelled' && (
              <>
                {cancelled.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 p-6 text-center flex flex-col items-center justify-center space-y-2">
                    <h3 className="text-xs font-bold text-slate-700">لا توجد حجوزات ملغاة</h3>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                    {cancelled.map((appt, idx) => (
                      <div
                        key={appt.id}
                        className="rounded-xl border border-slate-200 bg-white p-2.5 flex items-center gap-2.5 shadow-2xs"
                      >
                        <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-xs text-slate-600 truncate line-through">
                            {appt.patientName}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">{appt.patientId} · ملغي</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Late Arrival Re-Entry Dialog (خيار إعادة المريض المتأخر لقائمة الانتظار) ── */}
      <Dialog.Root
        open={Boolean(lateArrivalAppt)}
        onOpenChange={(isOpen: boolean) => {
          if (!isOpen) setLateArrivalAppt(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 transition-opacity" />
          <Dialog.Content
            className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-full max-w-md p-5 rounded-2xl bg-white shadow-2xl border border-slate-200/90 duration-200 outline-none"
            dir="rtl"
          >
            <div className="text-right space-y-1">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mb-1">
                <UserPlus className="w-5 h-5" />
              </div>
              <Dialog.Title className="text-base font-extrabold text-slate-900">
                إعادة المريض إلى قائمة الانتظار
              </Dialog.Title>
              <Dialog.Description className="text-xs text-slate-500">
                حضر المريض بعد تسجيله كـ &quot;لم يحضر&quot;. اختر طريقة إعادة إدراجه في قائمة انتظار اليوم:
              </Dialog.Description>
            </div>

            {lateArrivalAppt && (
              <div className="space-y-4 pt-3">
                {/* Patient info recap box */}
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1 text-right">
                  <div className="font-bold text-sm text-slate-900">
                    {lateArrivalAppt.patientName}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                    <span>{lateArrivalAppt.patientId}</span>
                    {lateArrivalAppt.appointmentTime && (
                      <span>· الموعد الأصلي: {formatTime12h(lateArrivalAppt.appointmentTime, { locale: 'ar' })}</span>
                    )}
                    {lateArrivalAppt.queueSequence && (
                      <span className="text-amber-700 font-bold">· الترتيب السابق: #{lateArrivalAppt.queueSequence}</span>
                    )}
                  </div>
                </div>

                {/* Resolution Option 1: Re-Admit to Waiting List (Checked In with Current Arrival Time) */}
                <button
                  type="button"
                  onClick={() => act(lateArrivalAppt.id, 'Checked In')}
                  disabled={isPending}
                  className="w-full text-right p-3 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-all cursor-pointer flex items-start gap-3 group"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                    <ArrowDownToLine className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-emerald-950">
                      1. تسجيل حضوره الآن وإضافته لقائمة الانتظار
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      يسجل وصوله الفعلي بالعيادة في الوقت الحالي ويضعه تلقائياً في دوره الطبيعي بقائمة الانتظار
                    </p>
                  </div>
                </button>

                {/* Resolution Option 2: Immediate Direct Admit */}
                <button
                  type="button"
                  onClick={() => act(lateArrivalAppt.id, 'In Examination')}
                  disabled={isPending}
                  className="w-full text-right p-3 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-all cursor-pointer flex items-start gap-3 group"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-blue-950">
                      2. إدخال فوري ومباشر لغرفة الكشف
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      إدخال المريض فوراً لغرفة الطبيب إذا كانت الغرفة متاحة أو في الحالات الطارئة
                    </p>
                  </div>
                </button>

                <div className="pt-1 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setLateArrivalAppt(null)}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    إلغاء
                  </Button>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ── Admission Guard Confirmation Modal (Double Admission Warning) ── */}
      <Dialog.Root
        open={!!pendingAdmitAppt}
        onOpenChange={(open) => {
          if (!open) setPendingAdmitAppt(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in" />
          <Dialog.Content className="fixed left-[50%] top-[50%] z-50 w-[95vw] max-w-md translate-x-[-50%] translate-y-[-50%] rounded-2xl bg-white p-5 sm:p-6 shadow-xl border border-slate-200 focus:outline-none text-right animate-in fade-in zoom-in-95">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-200">
                <AlertCircle className="w-5 h-5 text-amber-600 animate-pulse" />
              </div>
              <div className="flex-1 min-w-0">
                <Dialog.Title className="text-base font-extrabold text-slate-900">
                  {QUEUE_CONFIG.labels.confirmDuplicateAdmitTitle}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  {QUEUE_CONFIG.labels.confirmDuplicateAdmitOccupiedBy}{' '}
                  <strong className="text-slate-900 font-bold">
                    {inExam.map((p) => p.patientName).join('، ')}
                  </strong>
                  .
                </Dialog.Description>
              </div>
            </div>

            <div className="mt-3.5 p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-950 leading-relaxed">
              {QUEUE_CONFIG.labels.confirmDuplicateAdmitPrompt}
              <div className="mt-1.5 font-semibold text-slate-800">
                المريض المراد إدخاله:{' '}
                <span className="font-bold text-emerald-800">
                  {pendingAdmitAppt?.patientName} (#{pendingAdmitAppt?.patientId})
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPendingAdmitAppt(null)}
                className="h-9 px-4 rounded-xl text-xs font-semibold text-slate-700 border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
              >
                {QUEUE_CONFIG.labels.cancelButton}
              </Button>

              <Button
                type="button"
                onClick={handleConfirmAdmit}
                disabled={isPending}
                className="h-9 px-4 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-2xs cursor-pointer gap-1.5"
              >
                {isPending ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>{QUEUE_CONFIG.labels.confirmAdmitButton}</span>
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Patient Quick Card Modal with Financial & Clinical Controls */}
      <PatientQuickCardModal
        open={!!quickCardPatient}
        onOpenChange={(open) => !open && setQuickCardPatient(null)}
        patientId={quickCardPatient?.patientId || null}
        appointmentId={quickCardPatient?.appointmentId || null}
        onStatusUpdated={refresh}
      />

      {/* Action Error Toast / Banner (Rule §1: Fail Loud) */}
      {actionErrorNotice && (
        <div className="fixed bottom-5 left-5 z-50 rounded-xl bg-rose-600 text-white p-3.5 shadow-lg flex items-center gap-2.5 text-xs font-bold animate-in fade-in slide-in-from-bottom-3 max-w-md">
          <AlertCircle className="w-4 h-4 text-white shrink-0" />
          <span className="flex-1">{actionErrorNotice}</span>
          <button
            type="button"
            onClick={() => setActionErrorNotice(null)}
            className="hover:opacity-80 cursor-pointer p-0.5 text-white/90"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
