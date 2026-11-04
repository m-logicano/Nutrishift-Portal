import React, { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import { LiveQueueBoard } from '@/components/admin/LiveQueueBoard';

export default async function LiveQueuePage() {
  const staff = await requireStaff('admin', 'receptionist', 'dietitian');

  const [defaults, appointments] = await Promise.all([
    getClinicDefaults(),
    getTodayAppointments(),
  ]);

  const loggedInPractitionerId =
    staff.staffRole === 'dietitian'
      ? defaults.activePractitioners.find((p) => {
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
        activePractitioners={defaults.activePractitioners}
        defaults={defaults}
        loggedInPractitionerId={loggedInPractitionerId}
      />
    </Suspense>
  );
}
