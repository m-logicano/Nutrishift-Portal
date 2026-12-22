import { headers } from 'next/headers';
import {
  hasPermission,
  requirePermission,
} from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { aiProviderAdminService } from '@/modules/ai/application/ai-provider-admin.service';
import { AIProvidersCatalogView } from '@/views/admin/ai/AIProvidersCatalogView';
import { resolveAdminAiLocale } from '../_helpers';

export default async function AdminAIProvidersPage() {
  const ctx = await requirePermission('admin:ai:read');
  const [{ tenantId }, locale] = await Promise.all([
    resolveAuthorizedTenantId(await headers()),
    resolveAdminAiLocale(),
  ]);
  const canManageProviders = hasPermission(ctx, 'admin:ai:manage_providers');
  const canManageSharedVault = hasPermission(ctx, 'admin:ai:manage_shared_vault');

  const [providers, accounts] = await Promise.all([
    aiProviderAdminService.listProviders(),
    aiProviderAdminService.listVisibleAccounts({
      tenantId,
      includeSharedAndPlatform: canManageSharedVault,
    }),
  ]);

  return (
    <AIProvidersCatalogView
      providers={providers}
      accounts={accounts}
      canManageProviders={canManageProviders}
      locale={locale}
    />
  );
}
