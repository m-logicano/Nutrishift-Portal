import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings';
import { getFinancialOverview, getSalesInvoicesList } from '@/modules/admin/financial';
import { InvoicesLedgerView } from '@/components/admin/financial/views/InvoicesLedgerView';

export const metadata = {
  title: 'سجل الفواتير والمقبوضات | نيوتري شيفت',
  description: 'متابعة الفواتير المصدرة وغير المسددة ومؤشرات الإيرادات',
};

export default async function FinancialInvoicesPage() {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  const defaults = await getClinicDefaults();
  const primaryBranch = getPrimaryBranch(defaults);

  const [metrics, invoices] = await Promise.all([
    getFinancialOverview(primaryBranch.nameAr),
    getSalesInvoicesList({ limit: 50 }),
  ]);

  return (
    <InvoicesLedgerView
      invoices={invoices}
      metrics={metrics}
      staffRole={staff.staffRole || 'receptionist'}
      branchName={primaryBranch.nameAr}
    />
  );
}
