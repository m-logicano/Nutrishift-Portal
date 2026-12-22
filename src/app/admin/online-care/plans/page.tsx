import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getOnlineCareTaskboardAction } from '@/actions/online-care';
import { CareTaskboardView } from '@/components/admin/online-care/CareTaskboardView';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';

// Matches STORAGE_CONFIG.ERPNEXT.ROUTE_MAX_DURATION_SECONDS (Next.js requires a static literal)
export const maxDuration = 240;

export default async function OnlineCarePlansPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);

  const res = await getOnlineCareTaskboardAction();

  if (!res.success || !res.data) {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm"
      >
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
        <div>
          <div className="font-bold">{CARE_COPY.ar.errors.fetchFailed}</div>
          <div className="text-xs text-rose-700 mt-0.5">
            {res.error || CARE_COPY.ar.errors.fetchFailed}
          </div>
        </div>
      </div>
    );
  }

  return (
    <CareTaskboardView
      initialTaskboard={res.data}
      modality={CARE_CONFIG.modalities.online}
    />
  );
}
