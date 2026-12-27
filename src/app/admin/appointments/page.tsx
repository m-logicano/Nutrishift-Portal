import React, { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getActiveImpersonationSession } from '@/modules/auth/application/impersonation.service';
import {
  hasPermission,
  resolveEffectivePermissions,
} from '@/modules/auth/application/permission-engine';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import { AppointmentsDeskManager } from '@/components/admin/AppointmentsDeskManager';

export default async function AppointmentsDeskPage() {
  const [staff, impersonation, defaults, appointments] = await Promise.all([
    requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam),
    getActiveImpersonationSession(),
    getClinicDefaults(),
    getTodayAppointments(),
  ]);

  const isImpersonating = Boolean(impersonation);
  const permContext = await resolveEffectivePermissions(
    isImpersonating ? impersonation?.assumedUserId || '' : staff.userId || staff.email,
    isImpersonating ? impersonation?.assumedRole || staff.staffRole : staff.staffRole,
    isImpersonating,
    isImpersonating ? undefined : staff.email
  );

  const lifecyclePermissions = {
    canReschedule: hasPermission(permContext, 'clinical:appointments:reschedule'),
    canCancel: hasPermission(permContext, 'clinical:appointments:cancel'),
    canDelete: hasPermission(permContext, 'clinical:appointments:delete'),
  };

  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">جاري تحميل لوحة المواعيد...</div>}>
      <AppointmentsDeskManager
        defaults={defaults}
        initialAppointments={appointments}
        lifecyclePermissions={lifecyclePermissions}
      />
    </Suspense>
  );
}
