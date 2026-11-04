import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { FinancialLayoutClient } from '@/components/admin/financial/FinancialLayoutClient';

export interface FinancialLayoutProps {
  children: React.ReactNode;
}

export default async function FinancialLayout({ children }: FinancialLayoutProps) {
  const staff = await requireStaff('admin', 'receptionist');
  const defaults = await getClinicDefaults();

  return (
    <FinancialLayoutClient
      branchName={defaults.defaultClinicBranch}
      staffName={staff.name || staff.email}
    >
      {children}
    </FinancialLayoutClient>
  );
}
