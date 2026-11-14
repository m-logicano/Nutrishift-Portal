'use server';

import { getClinicDefaults, updateClinicDefaults, type PublicQueueDisplaySettings } from '@/modules/admin/clinic-settings';
import { requireStaff } from '@/lib/auth/guards';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import { getPractitionerDayScheduleSnapshot } from '@/modules/appointments/infrastructure/schedule.repo';
import { getClinicToday, getClinicNowMinutes } from '@/lib/timezone';
import { computeDoctorShiftTelemetry } from '@/modules/appointments/domain/doctor-shift-telemetry';
import { mapShiftStatusToOperationalStatus } from '@/modules/appointments/domain/queue-telemetry-contracts';
import { calculateShiftProgress, calculatePunctualityScore } from '@/modules/appointments/domain/doctor-duty-calculator';
import { timeStringToMinutes, timestampToMinutes } from '@/modules/appointments/domain/queue-card-timing';
import { formatTime12h } from '@/lib/formatters/time';
import type { PatientTvDisplayState } from '@/types/queue-display';

export async function getLiveTvQueueDataAction(clinicId?: string): Promise<PatientTvDisplayState> {
  const [defaults, allAppointments] = await Promise.all([
    getClinicDefaults(),
    getTodayAppointments(),
  ]);

  const todayStr = getClinicToday();
  const targetClinic = clinicId && clinicId !== 'all' ? clinicId : undefined;

  // Filter appointments if target clinic is set
  const appointments = targetClinic
    ? allAppointments.filter(
        (a) =>
          a.practitionerId === targetClinic ||
          a.practitionerName.toLowerCase().includes(targetClinic.toLowerCase())
      )
    : allAppointments;

  // Determine active practitioner from real clinic configuration
  const practitioner = targetClinic
    ? defaults.activePractitioners.find(
        (p) => p.id === targetClinic || p.name.toLowerCase().includes(targetClinic.toLowerCase())
      ) || defaults.activePractitioners[0]
    : defaults.activePractitioners[0];

  const practitionerId = practitioner?.id || targetClinic || '--';
  const practitionerName = practitioner?.name || (targetClinic ? `عيادة ${targetClinic}` : '--');
  const specialityArabic = practitioner?.specialty || '--';
  const roomNumber = targetClinic && targetClinic !== 'all' ? targetClinic : (practitioner?.id || '--');

  const nowMinutes = getClinicNowMinutes();

  // Schedule bounds & split-shift windows from real database (Fail Loud on error)
  const snapshot = practitioner?.id
    ? await getPractitionerDayScheduleSnapshot(practitioner.id, todayStr, nowMinutes)
    : null;
  if (snapshot?.configurationError) {
    console.error(`[TV Queue Display] Schedule configuration error for ${practitioner?.id}:`, snapshot.configurationError);
  }

  // Compute shift telemetry from actual appointment records
  const telemetry = computeDoctorShiftTelemetry({
    appointments,
    practitionerId,
    practitionerName,
    scheduleWindows: snapshot?.windows,
    scheduleBounds: snapshot?.activeBounds,
    nowMinutes,
    defaultDurationMinutes: defaults.defaultAppointmentDurationMinutes ?? 30,
  });

  const shiftStart = telemetry.schedStartFormatted || '--';
  const shiftEnd = telemetry.schedEndFormatted || '--';
  const progress = calculateShiftProgress(
    telemetry.schedStartFormatted,
    telemetry.schedEndFormatted,
    nowMinutes
  );

  const completedVisits = appointments.filter((a) => a.status === 'Closed');
  const inExamVisits = appointments.filter(
    (a) => a.status === 'In Examination' || a.clinicalStatus === 'In Exam'
  );
  const waitingVisits = appointments
    .filter((a) => a.status === 'Checked In')
    .sort((a, b) => {
      const aTs = a.checkInTimestamp || '';
      const bTs = b.checkInTimestamp || '';
      if (aTs && bTs) {
        const cmp = aTs.localeCompare(bTs);
        if (cmp !== 0) return cmp;
      } else if (aTs && !bTs) return -1;
      else if (!aTs && bTs) return 1;

      const minA = timeStringToMinutes(a.appointmentTime);
      const minB = timeStringToMinutes(b.appointmentTime);
      if (minA !== minB) return minA - minB;
      return (a.queueSequence ?? 999) - (b.queueSequence ?? 999);
    });

  // Active in-exam patient from real appointments
  let nowServing: PatientTvDisplayState['nowServing'] = null;
  if (inExamVisits.length > 0) {
    const active = inExamVisits[0];
    const ticketSeq = active.queueSequence ?? 1;
    const ticketNumber = `A-${ticketSeq.toString().padStart(2, '0')}`;

    let elapsed = 0;
    if (active.examinationStartTime) {
      const startMin = timestampToMinutes(active.examinationStartTime);
      if (startMin !== null && nowMinutes > startMin) {
        elapsed = nowMinutes - startMin;
      }
    } else {
      console.warn(`[TV Queue Display] In Examination appointment ${active.id} is missing examinationStartTime.`);
    }

    nowServing = {
      ticketNumber,
      patientName: active.patientName || '--',
      patientFileNumber: active.patientId || '--',
      callTimestamp: active.examinationStartTime
        ? formatTime12h(active.examinationStartTime.slice(11, 16), { locale: 'ar' })
        : active.appointmentTime
        ? formatTime12h(active.appointmentTime, { locale: 'ar' })
        : '--',
      elapsedConsultationMinutes: elapsed,
      targetDoorArabic: roomNumber,
    };
  }

  // Next in line from real waiting appointments
  let nextInLine: PatientTvDisplayState['nextInLine'] = null;
  if (waitingVisits.length > 0) {
    const nextAppt = waitingVisits[0];
    const nextSeq = nextAppt.queueSequence ?? 2;
    const avgDuration = telemetry.averageVisitDurationMinutes || 0;
    nextInLine = {
      ticketNumber: `A-${nextSeq.toString().padStart(2, '0')}`,
      patientName: nextAppt.patientName || '--',
      scheduledTime: nextAppt.appointmentTime
        ? formatTime12h(nextAppt.appointmentTime, { locale: 'ar' })
        : '--',
      estimatedWaitMinutes: avgDuration > 0 ? Math.round(avgDuration * 0.5) : 0,
      status: 'vital_signs_ready',
    };
  }

  // Upcoming stream from remaining real waiting appointments
  const avgDuration = telemetry.averageVisitDurationMinutes || 0;
  const upcomingStream: PatientTvDisplayState['upcomingStream'] = waitingVisits
    .slice(1, 6)
    .map((appt, idx) => {
      const seq = appt.queueSequence ?? idx + 3;
      return {
        ticketNumber: `A-${seq.toString().padStart(2, '0')}`,
        patientName: appt.patientName || '--',
        scheduledTime: appt.appointmentTime
          ? formatTime12h(appt.appointmentTime, { locale: 'ar' })
          : '--',
        estimatedWaitMinutes: avgDuration > 0 ? Math.round(avgDuration * (idx + 1)) : 0,
        status: idx === 0 ? 'arrived' : 'waiting_in_lounge',
      };
    });

  const isDelayed = telemetry.doctorDelayMinutes > 0;
  const realPunctuality =
    telemetry.schedStartFormatted && telemetry.doctorArrivalTimeFormatted
      ? calculatePunctualityScore(telemetry.schedStartFormatted, telemetry.doctorArrivalTimeFormatted)
      : isDelayed
      ? Math.max(50, 100 - telemetry.doctorDelayMinutes * 2)
      : 100;

  const branchLabel = defaults.defaultClinicBranch
    ? defaults.defaultClinicBranch.toLowerCase().includes('main')
      ? 'الفرع الرئيسي'
      : defaults.defaultClinicBranch
    : 'الفرع الرئيسي';

  return {
    clinicId: targetClinic || 'all',
    clinicNameArabic: `عيادات نوتري شيفت (${branchLabel})`,
    roomBadge: roomNumber,
    doctor: {
      practitionerId,
      practitionerName,
      specialityArabic,
      roomNumber,
      status: mapShiftStatusToOperationalStatus(telemetry.status, isDelayed),
      statusLabel: telemetry.statusLabel,
      shiftStart,
      shiftEnd,
      actualClockIn: telemetry.doctorArrivalTimeFormatted || '--',
      firstExamStartTime: telemetry.firstExamStartTimeFormatted || '--',
      doctorDelayMinutes: telemetry.doctorDelayMinutes,
      doctorDelayFormatted:
        telemetry.doctorDelayFormatted ||
        (isDelayed
          ? `${telemetry.doctorDelayMinutes} د تأخير`
          : telemetry.doctorArrivalTimeFormatted
          ? 'في الموعد تماماً ✓'
          : '--'),
      elapsedShiftMinutes: progress.elapsedMinutes,
      totalShiftMinutes: progress.totalMinutes,
      progressPercentage: progress.progressPercentage,
      totalBookedCount: telemetry.totalBooked,
      completedVisitsCount: completedVisits.length,
      waitingQueueCount: waitingVisits.length,
      remainingCount: telemetry.remainingCount,
      punctualityPercentage: realPunctuality,
      avgConsultationMinutes: telemetry.averageVisitDurationMinutes || 0,
    },
    nowServing,
    nextInLine,
    upcomingStream,
    lastUpdatedTimestamp: new Date().toISOString(),
    marqueeAnnouncements:
      defaults.publicQueueDisplaySettings?.announcements?.filter((a) => a.active).map((a) => a.text) || [
        'يرجى من السادة المراجعين الكرام تجهيز بطاقة الهوية والتحاليل المخبرية السابقة قبل الدخول للطبيب',
        'يرجى إبقاء الهواتف في وضع الصامت داخل صالة الانتظار للحفاظ على هدوء وراحة المرضى',
        'استشارات التغذية العلاجية ومتابعة القياسات متوفرة يومياً من 9 صباحاً حتى 8 مساءً',
      ],
    marqueeTitle: defaults.publicQueueDisplaySettings?.marqueeTitle || 'تنبيهات العيادة:',
    publicViewNotes: defaults.publicQueueDisplaySettings?.publicViewNotes || [
      'الرجاء التواجد في صالة الانتظار قبل الموعد بـ 10 دقائق لإجراء الفحوصات الأولية.',
      'في حال التأخر عن الموعد لأكثر من 15 دقيقة، سيتم إعادة جدولة الدور وفقاً للطاقة الاستيعابية.',
      'يرجى إبراز الباركود أو رقم التذكرة لموظف الاستقبال عند الدخول.',
    ],
    structuredAnnouncements: defaults.publicQueueDisplaySettings?.announcements || [],
    mobileTrackingUrl: 'https://nutrishift.app/track',
  };
}

/**
 * Updates public queue display settings, announcements marquee, and Visits-Queue-Public-View notes
 */
export async function updatePublicQueueDisplaySettingsAction(
  settings: Partial<PublicQueueDisplaySettings>
) {
  try {
    const staff = await requireStaff('admin', 'receptionist');
    const defaults = await getClinicDefaults();
    const currentSettings = defaults.publicQueueDisplaySettings;

    const mergedSettings: PublicQueueDisplaySettings = {
      ...currentSettings,
      ...settings,
      announcements: settings.announcements ?? currentSettings.announcements,
      publicViewNotes: settings.publicViewNotes ?? currentSettings.publicViewNotes,
    };

    const res = await updateClinicDefaults(
      {
        publicQueueDisplaySettings: mergedSettings,
      },
      {
        email: staff.email,
        role: staff.staffRole,
      }
    );

    return { success: true, settings: res.publicQueueDisplaySettings };
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : 'فشل تحديث إعدادات وتنبيهات شاشة الانتظار';
    return { success: false, error: errorMsg };
  }
}
