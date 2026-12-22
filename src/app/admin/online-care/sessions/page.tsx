import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getOnlineCareDaySessionsAction } from '@/actions/online-care';
import { OnlineCareSessionsView } from '@/components/admin/online-care/OnlineCareSessionsView';
import { getClinicToday } from '@/lib/timezone';
import { AlertCircle } from 'lucide-react';
import { CARE_COPY } from '@/copy/care';

export default async function OnlineCareSessionsPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  const today = getClinicToday();
  const res = await getOnlineCareDaySessionsAction(today);

  if (!res.success || !res.data) {
    return (
      <div className="p-6 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium flex items-center gap-2.5">
        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
        <span>{res.error || CARE_COPY.ar.errors.fetchFailed}</span>
      </div>
    );
  }

  return <OnlineCareSessionsView initialData={res.data} />;
}
