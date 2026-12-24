import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import {
  getCatalogServicesFromCache,
  getServiceDiscountRulesFromCache,
} from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { getClinicToday } from '@/lib/timezone';
import { DiscountsLedgerView } from '@/views/admin/catalog/DiscountsLedgerView';

export const dynamic = 'force-dynamic';

export default async function CatalogDiscountsPage() {
  await requirePermission('catalog:discounts:manage');

  const [rules, services] = await Promise.all([
    getServiceDiscountRulesFromCache(),
    getCatalogServicesFromCache(),
  ]);

  return (
    <DiscountsLedgerView
      initialRules={rules}
      services={services}
      todayIso={getClinicToday()}
    />
  );
}
