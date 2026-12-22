import React, { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import { LiveQueueBoard } from '@/components/admin/LiveQueueBoard';
import { getPractitionerDayScheduleSnapshot } from '@/modules/appointments/infrastructure/schedule.repo';
import type { WorkingWindow } from '@/modules/appointments/domain/appointment.types';
import { getClinicToday, getClinicNowMinutes } from '@/lib/timezone';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { investigationAlertSinkRegistry } from '@/modules/investigations/infrastructure/alert-sink-registry';

export default async function LiveQueuePage() {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  const [defaults, appointments, criticalInvestigationAlerts] = await Promise.all([
    getClinicDefaults(),
    getTodayAppointments(undefined, { modality: 'In-Clinic' }),
    investigationAlertSinkRegistry.listTenantCriticalAlerts(getRequiredDefaultTenantId()),
  ]);

  const activePractitioners = (defaults.activePractitioners ?? []).filter(
    (practitioner) => practitioner.active !== false
  );

  const todayStr = getClinicToday();
  const nowMinutes = getClinicNowMinutes();
  const practitionerSchedules: Record<string, { schedStart: string | null; schedEnd: string | null }> = {};
  const practitionerScheduleWindows: Record<string, WorkingWindow[]> = {};
  const scheduleErrors: Record<string, string> = {};

  await Promise.all(
    activePractitioners.map(async (practitioner) => {
      try {
        const snapshot = await getPractitionerDayScheduleSnapshot(practitioner.id, todayStr, nowMinutes);
        practitionerSchedules[practitioner.id] = {
          schedStart: snapshot.activeBounds.schedStart,
          schedEnd: snapshot.activeBounds.schedEnd,
        };
        practitionerScheduleWindows[practitioner.id] = snapshot.windows;
        if (snapshot.configurationError) {
          scheduleErrors[practitioner.id] = snapshot.configurationError;
        }
      } catch (err: unknown) {
        const reason = err instanceof Error ? err.message : String(err);
        console.error(`[LiveQueuePage] Schedule fetch error for ${practitioner.id}:`, err);
        practitionerSchedules[practitioner.id] = { schedStart: null, schedEnd: null };
        practitionerScheduleWindows[practitioner.id] = [];
        scheduleErrors[practitioner.id] = reason;
      }
    })
  );

  const loggedInPractitionerId =
    staff.staffRole === 'dietitian'
      ? activePractitioners.find((p) => {
          const normSession = staff.name?.toLowerCase().trim() || '';
          const normId = p.id.toLowerCase().trim();
          const normName = p.name.toLowerCase().trim();
          return (
            normId === normSession ||
            normName === normSession ||
            (normSession && normName.includes(normSession))
          );
        })?.id
      : undefined;

  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-slate-500">
          جاري تحميل شاشة انتظار المرضى...
        </div>
      }
    >
      <LiveQueueBoard
        initialAppointments={appointments}
        activePractitioners={activePractitioners}
        defaults={defaults}
        loggedInPractitionerId={loggedInPractitionerId}
        practitionerSchedules={practitionerSchedules}
        practitionerScheduleWindows={practitionerScheduleWindows}
        scheduleErrors={scheduleErrors}
        criticalInvestigationAlerts={criticalInvestigationAlerts}
      />
    </Suspense>
  );
}
