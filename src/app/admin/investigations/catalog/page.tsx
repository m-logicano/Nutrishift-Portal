import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { hasPermission, requirePermission } from '@/modules/auth/application/permission-engine';
import { catalogAdminService } from '@/modules/investigations/application/catalog-admin.service';
import { InvestigationCatalogManagerView } from '@/views/admin/investigations/InvestigationCatalogManagerView';

/**
 * Dynamic Clinical Investigations Catalog, Analyte Reference Ranges & Order Panels Workspace.
 */
export default async function AdminInvestigationsCatalogPage(): Promise<React.ReactElement> {
  const ctx = await requirePermission('clinical:investigations:read');
  const { locale } = await resolveAdminLocale();
  const tenantId = getRequiredDefaultTenantId();
  const overview = await catalogAdminService.listCatalogOverview(tenantId, {
    practitionerId: ctx.userId,
  });

  return (
    <InvestigationCatalogManagerView
      locale={locale}
      canManageGlobal={hasPermission(ctx, 'clinical:investigations:catalog_manage')}
      initialCategories={overview.categories}
      initialItems={overview.items}
      initialPanels={overview.panels}
      initialAliases={overview.aliases}
    />
  );
}
