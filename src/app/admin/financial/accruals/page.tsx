import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicToday } from '@/lib/timezone';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getAccrualsLedger } from '@/modules/admin/financial-accruals';
import { AccrualsLedgerView } from '@/components/admin/financial/views/AccrualsLedgerView';

export const metadata = {
  title: 'مستحقات ونسب الأطباء | نيوتري شيفت',
  description: 'نظام احتساب ومطابقة مستحقات وعمولات الأطباء والممارسين الصحيين',
};

export default async function FinancialAccrualsPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAudit);

  const today = getClinicToday();
  const startDate = `${today.substring(0, 7)}-01`;
  const endDate = today;

  const [defaults, initialData] = await Promise.all([
    getClinicDefaults(),
    getAccrualsLedger({ startDate, endDate }).catch((err) => {
      console.warn('[FinancialAccrualsPage] Error fetching initial accruals:', err);
      return undefined;
    }),
  ]);

  const activePractitioners = defaults.activePractitioners
    .filter((p) => p.active)
    .map((p) => ({ id: p.id, name: p.name }));

  return (
    <AccrualsLedgerView
      initialData={initialData}
      initialFilters={{ startDate, endDate }}
      activePractitioners={activePractitioners}
    />
  );
}
