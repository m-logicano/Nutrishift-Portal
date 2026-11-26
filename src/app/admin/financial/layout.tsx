import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings';
import { FinancialLayoutClient } from '@/components/admin/financial/FinancialLayoutClient';

export interface FinancialLayoutProps {
  children: React.ReactNode;
}

export default async function FinancialLayout({ children }: FinancialLayoutProps) {
  const staff = await requireStaff('admin', 'receptionist');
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
