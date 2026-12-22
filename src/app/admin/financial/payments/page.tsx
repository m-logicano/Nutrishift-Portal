import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings';
import { getPaymentEntriesList } from '@/modules/admin/financial-payments';
import { PaymentsLedgerView } from '@/components/admin/financial/views/PaymentsLedgerView';

export const metadata = {
  title: 'سجل المقبوضات والمدفوعات | نيوتري شيفت',
  description: 'متابعة سندات القبض وحركات الخزينة والحسابات البنكية',
};

interface Props {
  searchParams?: Promise<{
    mode?: string;
    search?: string;
  }>;
}

export default async function FinancialPaymentsPage({ searchParams }: Props) {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  const defaults = await getClinicDefaults();
  const primaryBranch = getPrimaryBranch(defaults);
  const resolvedParams = searchParams ? await searchParams : undefined;

  const data = await getPaymentEntriesList({
    modeOfPayment: resolvedParams?.mode === 'All' ? undefined : resolvedParams?.mode,
    searchQuery: resolvedParams?.search?.trim() || undefined,
    limit: 100,
  });

  return (
    <PaymentsLedgerView
      branchName={primaryBranch.nameAr}
      initialEntries={data.entries}
      initialTotalAmount={data.totalAmount}
      initialCashTotal={data.cashTotal}
      initialCardTotal={data.cardTotal}
      initialTransferTotal={data.transferTotal}
    />
  );
}
