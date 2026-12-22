import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings';
import { getRefundCreditNotesList } from '@/modules/admin/financial-refunds';
import { RefundsLedgerView } from '@/components/admin/financial/views/RefundsLedgerView';

export const metadata = {
  title: 'سجل المرتجعات والإشعارات الدائنة | نيوتري شيفت',
  description: 'متابعة فواتير الإرجاع واسترداد المبالغ الصادرة للمرضى',
};

interface Props {
  searchParams?: Promise<{
    search?: string;
  }>;
}

export default async function FinancialRefundsPage({ searchParams }: Props) {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAudit);
  const defaults = await getClinicDefaults();
  const primaryBranch = getPrimaryBranch(defaults);
  const resolvedParams = searchParams ? await searchParams : undefined;

  const data = await getRefundCreditNotesList({
    searchQuery: resolvedParams?.search?.trim() || undefined,
    limit: 100,
  });

  return (
    <RefundsLedgerView
      branchName={primaryBranch.nameAr}
      initialRecords={data.records}
      initialTotalRefundAmount={data.totalRefundAmount}
    />
  );
}
