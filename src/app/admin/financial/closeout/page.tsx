import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings';
import { getDailyShiftSummary } from '@/modules/admin/financial';
import { ShiftCloseoutView } from '@/components/admin/financial/views/ShiftCloseoutView';

export const metadata = {
  title: 'تقفيل الخزينة والوردية | نيوتري شيفت',
  description: 'جرد وإغلاق نقطة البيع وتسليم الخزينة والدرج لعيادات نيوتري شيفت',
};

export default async function FinancialCloseoutPage() {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  const defaults = await getClinicDefaults();
  const primaryBranch = getPrimaryBranch(defaults);

  const summary = await getDailyShiftSummary(undefined, primaryBranch.nameAr);

  return (
    <ShiftCloseoutView
      summary={summary}
      staffName={staff.name || staff.email}
      branchName={primaryBranch.nameAr}
    />
  );
}
