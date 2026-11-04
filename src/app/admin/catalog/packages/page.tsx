import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import {
  getCompositePackagesFromCache,
  getCatalogServicesFromCache,
} from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { PackagesLedgerView } from '@/components/admin/catalog/views/PackagesLedgerView';

export default async function CatalogPackagesPage() {
  await requireStaff('admin');

  const [packages, services] = await Promise.all([
    getCompositePackagesFromCache(),
    getCatalogServicesFromCache(),
  ]);

  return (
    <PackagesLedgerView
      initialPackages={packages}
      availableServices={services}
    />
  );
}
