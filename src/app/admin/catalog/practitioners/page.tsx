import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import {
  getCatalogServicesFromCache,
  getCompositePackagesFromCache,
  getDoctorCustomizationsFromCache,
} from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { PractitionerPreferencesView } from '@/components/admin/catalog/views/PractitionerPreferencesView';

export default async function CatalogPractitionersPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  const [defaults, services, packages, customizations] = await Promise.all([
    getClinicDefaults(),
    getCatalogServicesFromCache(),
    getCompositePackagesFromCache(),
    getDoctorCustomizationsFromCache(),
  ]);

  return (
    <PractitionerPreferencesView
      practitioners={defaults.activePractitioners}
      initialCustomizations={customizations}
      services={services}
      packages={packages}
    />
  );
}
