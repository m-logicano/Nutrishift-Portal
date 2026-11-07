import React from 'react';
import { headers } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import { ProviderAccountsView } from '@/views/communications/ProviderAccountsView';
import { listProviderAccountsAction } from '@/actions/communications';
import { tenantResolverService } from '@/modules/tenants/application/tenant-resolver.service';

export const dynamic = 'force-dynamic';

export default async function ProviderAccountsPage() {
  const staff = await requireStaff();
  const reqHeaders = await headers();
  let tenantId = (staff as unknown as { tenantId?: string })?.tenantId;
  if (!tenantId) {
    try {
      const resolved = await tenantResolverService.resolveFromRequest(reqHeaders);
      tenantId = resolved.tenantId;
    } catch {
      tenantId = 'nutrishift';
    }
  }

  const accounts = await listProviderAccountsAction(tenantId);

  return <ProviderAccountsView tenantId={tenantId} initialAccounts={accounts} />;
}
