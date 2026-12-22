import React from 'react';
import { cookies } from 'next/headers';
import { AlertTriangle } from 'lucide-react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getCareTaskboardAction } from '@/actions/care';
import { listClinicPlansAction } from '@/actions/clinic-plans';
import { ClinicPlansView } from '@/components/admin/care/ClinicPlansView';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';

// Matches STORAGE_CONFIG.ERPNEXT.ROUTE_MAX_DURATION_SECONDS (Next.js requires a static literal)
export const maxDuration = 240;

export default async function ClinicCarePlansPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);

  const [cookieStore, taskboardRes, plansRes] = await Promise.all([
    cookies(),
    getCareTaskboardAction(CARE_CONFIG.modalities.clinic),
    listClinicPlansAction(),
  ]);
  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value || cookieStore.get('NS_LOCALE')?.value;
  const isEn = rawLocale?.toLowerCase() === 'en';
  const copy = isEn ? CARE_COPY.en : CARE_COPY.ar;

  if (!taskboardRes.success && !plansRes.success) {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm"
      >
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
        <div>
          <div className="font-bold">{copy.errors.fetchFailed}</div>
          <div className="text-xs text-rose-700 mt-0.5">
            {plansRes.error || taskboardRes.error || copy.errors.fetchFailed}
          </div>
        </div>
      </div>
    );
  }

  const plans = plansRes.success && plansRes.data ? plansRes.data : [];
  const dueTasks = taskboardRes.success && taskboardRes.data?.mealPlansDue ? taskboardRes.data.mealPlansDue : [];

  return (
    <ClinicPlansView
      initialPlans={plans}
      initialDueTasks={dueTasks}
    />
  );
}
