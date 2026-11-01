import React, { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import { LiveQueueBoard } from '@/components/admin/LiveQueueBoard';

export default async function LiveQueuePage() {
  await requireStaff('admin', 'receptionist');

  const [defaults, appointments] = await Promise.all([
    getClinicDefaults(),
    getTodayAppointments(),
  ]);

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
      />
    </Suspense>
  );
}
