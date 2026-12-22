import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings';
import { getSalesInvoicesList } from '@/modules/admin/financial';
import { InsuranceLedgerView } from '@/components/admin/financial/views/InsuranceLedgerView';

export const metadata = {
  title: 'مطالبات التأمين الطبي | نيوتري شيفت',
  description: 'متابعة فواتير ومطالبات شركات التأمين والنقابات الطبية',
};

export default async function FinancialInsurancePage() {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  const defaults = await getClinicDefaults();
  const primaryBranch = getPrimaryBranch(defaults);

  const invoices = await getSalesInvoicesList({ limit: 100 });

  return (
    <InsuranceLedgerView
      invoices={invoices}
      branchName={primaryBranch.nameAr}
    />
  );
}
