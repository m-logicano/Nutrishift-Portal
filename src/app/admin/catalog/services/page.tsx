import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getCatalogServicesFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { ServicesLedgerView } from '@/components/admin/catalog/views/ServicesLedgerView';

export default async function CatalogServicesPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  const services = await getCatalogServicesFromCache();

  return <ServicesLedgerView initialServices={services} />;
}
