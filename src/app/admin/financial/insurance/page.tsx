import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getSalesInvoicesList } from '@/modules/admin/financial';
import { InsuranceLedgerView } from '@/components/admin/financial/views/InsuranceLedgerView';

export const metadata = {
  title: 'مطالبات التأمين الطبي | نيوتري شيفت',
  description: 'متابعة فواتير ومطالبات شركات التأمين والنقابات الطبية',
};

export default async function FinancialInsurancePage() {
  await requireStaff('admin', 'receptionist');
  const defaults = await getClinicDefaults();

  const invoices = await getSalesInvoicesList({ limit: 100 });

  return (
    <InsuranceLedgerView
      invoices={invoices}
      branchName={defaults.defaultClinicBranch}
    />
  );
}
