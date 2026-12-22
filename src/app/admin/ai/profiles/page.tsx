import { headers } from 'next/headers';
import {
  hasPermission,
  requirePermission,
} from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { aiProviderAdminService } from '@/modules/ai/application/ai-provider-admin.service';
import { AIRoutingProfilesView } from '@/views/admin/ai/AIRoutingProfilesView';
import { resolveAdminAiLocale } from '../_helpers';

export default async function AdminAIProfilesPage() {
  const ctx = await requirePermission('admin:ai:read');
  const [{ tenantId }, locale] = await Promise.all([
    resolveAuthorizedTenantId(await headers()),
    resolveAdminAiLocale(),
  ]);
  const canManageProfiles = hasPermission(ctx, 'admin:ai:manage_profiles');
  const canManageSharedVault = hasPermission(ctx, 'admin:ai:manage_shared_vault');

  const [profiles, providers, accounts] = await Promise.all([
    aiProviderAdminService.listRoutingProfiles(tenantId),
    aiProviderAdminService.listProviders({ activeOnly: true }),
    aiProviderAdminService.listVisibleAccounts({
      tenantId,
      includeSharedAndPlatform: canManageSharedVault,
    }),
  ]);

  return (
    <AIRoutingProfilesView
      profiles={profiles}
      providers={providers}
      accounts={accounts}
      currentTenantId={tenantId}
      canManageProfiles={canManageProfiles}
      canManageSharedVault={canManageSharedVault}
      locale={locale}
    />
  );
}
