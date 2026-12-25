import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { requireStaff } from '@/lib/auth/guards';
import { resolveEffectivePermissions } from '@/modules/auth/application/permission-engine';
import { resourceCategoryRepo } from '@/modules/resources/infrastructure/repos/resource-category.repo';
import { ResourceCategoriesView } from '@/views/admin/resources/ResourceCategoriesView';

export const dynamic = 'force-dynamic';

export default async function AdminResourceCategoriesPage() {
  const tenantId = getRequiredDefaultTenantId();
  const staff = await requireStaff();
  const [locale, effectivePerms, categories] = await Promise.all([
    resolveAdminLocale(),
    resolveEffectivePermissions(staff.userId, staff.staffRole, false, staff.email),
    resourceCategoryRepo.list(tenantId),
  ]);
  const canManage = effectivePerms.permissions.includes('catalog:resources:manage');

  return (
    <ResourceCategoriesView
      initialCategories={categories}
      canManage={canManage}
      locale={locale.locale}
    />
  );
}
