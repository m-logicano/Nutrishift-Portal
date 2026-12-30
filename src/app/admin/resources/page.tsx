import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { requireStaff } from '@/lib/auth/guards';
import { resolveEffectivePermissions } from '@/modules/auth/application/permission-engine';
import { resourceCatalogService } from '@/modules/resources/application/resource-catalog.service';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { registeredAssetRepo } from '@/modules/resources/infrastructure/repos/registered-asset.repo';
import { resourceCategoryRepo } from '@/modules/resources/infrastructure/repos/resource-category.repo';
import { ResourceLibraryView } from '@/views/admin/resources/ResourceLibraryView';

export const dynamic = 'force-dynamic';

export default async function AdminResourcesLibraryPage() {
  ensureResourceProvidersBootstrapped();
  const tenantId = getRequiredDefaultTenantId();
  const staff = await requireStaff();
  const [locale, effectivePerms, catalogItems, categories, assets, templates, usageMap] =
    await Promise.all([
      resolveAdminLocale(),
      resolveEffectivePermissions(staff.userId, staff.staffRole, false, staff.email),
      resourceCatalogService.listUnifiedCatalog({ tenantId, activeOnly: false }),
      resourceCategoryRepo.list(tenantId),
      registeredAssetRepo.list(tenantId),
      messageTemplateService.listTemplates(tenantId),
      resourceCatalogService.buildWorkflowUsageMap(tenantId),
    ]);
  const canManage = effectivePerms.permissions.includes('catalog:resources:manage');

  const usageByRefKey: Record<string, Array<{ workflowId: string; workflowName: string; isActive: boolean }>> = {};
  for (const [key, list] of usageMap.entries()) {
    usageByRefKey[key] = list.map((u) => ({
      workflowId: u.workflowId,
      workflowName: u.workflowName,
      isActive: u.isActive,
    }));
  }

  return (
    <ResourceLibraryView
      initialCatalog={catalogItems}
      categories={categories}
      registeredAssets={assets}
      templates={templates}
      usageByRefKey={usageByRefKey}
      canManage={canManage}
      locale={locale.locale}
    />
  );
}
