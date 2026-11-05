import React from 'react';
import { ProviderAccountsView } from './views/ProviderAccountsView';
import { listProviderAccountsAction } from '@/actions/communications';

export default async function ProviderAccountsPage() {
  const tenantId = 'clinic_main';
  const accounts = await listProviderAccountsAction(tenantId);

  return <ProviderAccountsView tenantId={tenantId} initialAccounts={accounts} />;
}
