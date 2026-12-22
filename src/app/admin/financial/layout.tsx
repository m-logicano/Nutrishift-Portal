import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings';
import { FinancialLayoutClient } from '@/components/admin/financial/FinancialLayoutClient';

export interface FinancialLayoutProps {
  children: React.ReactNode;
}

export default async function FinancialLayout({ children }: FinancialLayoutProps) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  const defaults = await getClinicDefaults();
  const primaryBranch = getPrimaryBranch(defaults);

  return (
    <FinancialLayoutClient
      branchName={primaryBranch.nameAr}
      staffName={staff.name || staff.email}
    >
      {children}
    </FinancialLayoutClient>
  );
}
