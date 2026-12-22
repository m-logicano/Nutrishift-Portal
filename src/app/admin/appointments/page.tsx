import React, { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import { AppointmentsDeskManager } from '@/components/admin/AppointmentsDeskManager';

export default async function AppointmentsDeskPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  const [defaults, appointments] = await Promise.all([
    getClinicDefaults(),
    getTodayAppointments(),
  ]);

  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">جاري تحميل لوحة المواعيد...</div>}>
      <AppointmentsDeskManager
        defaults={defaults}
        initialAppointments={appointments}
      />
    </Suspense>
  );
}
