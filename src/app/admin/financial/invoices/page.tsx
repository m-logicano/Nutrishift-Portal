import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getFinancialOverview, getSalesInvoicesList } from '@/modules/admin/financial';
import { InvoicesLedgerView } from '@/components/admin/financial/views/InvoicesLedgerView';

export const metadata = {
  title: 'سجل الفواتير والمقبوضات | نيوتري شيفت',
  description: 'متابعة الفواتير المصدرة وغير المسددة ومؤشرات الإيرادات',
};

export default async function FinancialInvoicesPage() {
  const staff = await requireStaff('admin', 'receptionist');
  const defaults = await getClinicDefaults();

  const [metrics, invoices] = await Promise.all([
    getFinancialOverview(defaults.defaultClinicBranch),
    getSalesInvoicesList({ limit: 50 }),
  ]);

  return (
    <InvoicesLedgerView
      invoices={invoices}
      metrics={metrics}
      staffRole={staff.staffRole || 'receptionist'}
      branchName={defaults.defaultClinicBranch}
    />
  );
}
