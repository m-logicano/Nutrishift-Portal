import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getCatalogServicesFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { ServicesLedgerView } from '@/components/admin/catalog/views/ServicesLedgerView';

export default async function CatalogServicesPage() {
  await requireStaff('admin');

  const services = await getCatalogServicesFromCache();

  return <ServicesLedgerView initialServices={services} />;
}
