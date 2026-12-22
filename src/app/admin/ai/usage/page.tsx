import { headers } from 'next/headers';
import {
  hasPermission,
  requirePermission,
} from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { aiProviderAdminService } from '@/modules/ai/application/ai-provider-admin.service';
import { aiUsageRepository } from '@/modules/ai/infrastructure/repos/ai-usage.repo';
import { AIUsageTelemetryView } from '@/views/admin/ai/AIUsageTelemetryView';
import { resolveAdminAiLocale } from '../_helpers';

export default async function AdminAIUsagePage() {
  const ctx = await requirePermission('admin:ai:read');
  const [{ tenantId }, locale] = await Promise.all([
    resolveAuthorizedTenantId(await headers()),
    resolveAdminAiLocale(),
  ]);
  const canManageSharedVault = hasPermission(ctx, 'admin:ai:manage_shared_vault');

  const [rows, accounts, profiles] = await Promise.all([
    aiUsageRepository.queryUsageStats({
      tenantId: canManageSharedVault ? undefined : tenantId,
    }),
    aiProviderAdminService.listVisibleAccounts({
      tenantId,
      includeSharedAndPlatform: canManageSharedVault,
    }),
    aiProviderAdminService.listRoutingProfiles(tenantId),
  ]);

  return (
    <AIUsageTelemetryView
      initialRows={rows}
      accounts={accounts}
      profiles={profiles}
      locale={locale}
    />
  );
}
