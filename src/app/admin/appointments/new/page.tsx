import React, { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { NewAppointmentBookingView } from '@/components/admin/appointments/NewAppointmentBookingView';

export default async function NewAppointmentPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  const defaults = await getClinicDefaults();

  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-slate-500">
          {APPOINTMENTS_COPY.ar.desk.loadingNewBookingPage}
        </div>
      }
    >
      <NewAppointmentBookingView defaults={defaults} />
    </Suspense>
  );
}
