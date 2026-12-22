import { headers } from 'next/headers';
import {
  hasPermission,
  requirePermission,
} from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { aiProviderAdminService } from '@/modules/ai/application/ai-provider-admin.service';
import { AIAccountsVaultView } from '@/views/admin/ai/AIAccountsVaultView';
import { loadTenantOptions, resolveAdminAiLocale } from '../_helpers';

export default async function AdminAIAccountsPage() {
  const ctx = await requirePermission('admin:ai:read');
  const [{ tenantId }, locale] = await Promise.all([
    resolveAuthorizedTenantId(await headers()),
    resolveAdminAiLocale(),
  ]);
  const canManageAccounts = hasPermission(ctx, 'admin:ai:manage_accounts');
  const canManageSharedVault = hasPermission(ctx, 'admin:ai:manage_shared_vault');

  const [providers, accounts, tenants] = await Promise.all([
    aiProviderAdminService.listProviders({ activeOnly: true }),
    aiProviderAdminService.listVisibleAccounts({
      tenantId,
      includeSharedAndPlatform: canManageSharedVault,
    }),
    loadTenantOptions(tenantId),
  ]);

  return (
    <AIAccountsVaultView
      accounts={accounts}
      providers={providers}
      tenants={tenants}
      currentTenantId={tenantId}
      canManageAccounts={canManageAccounts}
      canManageSharedVault={canManageSharedVault}
      locale={locale}
    />
  );
}
