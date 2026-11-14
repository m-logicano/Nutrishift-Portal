import { describe, it, expect } from 'vitest';
import type { CatalogItem } from '@/modules/catalog/types';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import {
  resolveDoctorCustomization,
  resolveEffectiveCatalogItems,
} from '@/modules/catalog/domain/practitioner-customization-resolver';

describe('Quick Booking Form Customization Logic (US1 - T005)', () => {
  const mockDefaults: Partial<ClinicDefaults> = {
    activePractitioners: [
      {
        id: 'Mahmoud Mostafa',
        name: 'د. محمود مصطفى',
        specialty: 'استشاري التغذية العلاجية والسمنة',
        active: true,
      },
      {
        id: 'Dr. Nada Ahmed',
        name: 'د. ندى أحمد',
        specialty: 'أخصائي التغذية العلاجية والسمنة',
        active: true,
      },
    ],
    defaultAppointmentDurationMinutes: 30,
    practitionerCustomizations: {
      'Mahmoud Mostafa': {
        practitioner_id: 'Mahmoud Mostafa',
        allowed_service_ids: ['new_visit'],
        allowed_package_ids: [],
        service_overrides: {
          new_visit: {
            custom_duration_minutes: 15,
            custom_rate_egp: 600,
            is_available: true,
          },
          vip_visit: {
            custom_duration_minutes: 20,
            is_available: false,
          },
        },
        package_overrides: {},
        buffer_minutes: 0,
      },
      'Dr. Nada Ahmed': {
        practitioner_id: 'Dr. Nada Ahmed',
        allowed_service_ids: [],
        allowed_package_ids: [],
        service_overrides: {
          vip_visit: {
            custom_rate_egp: 800,
            custom_duration_minutes: 40,
            is_available: true,
          },
        },
        package_overrides: {},
        buffer_minutes: 0,
      },
    },
  };

  const catalog: CatalogItem[] = [
    {
      id: 'new_visit',
      item_code: 'new_visit',
      item_name: 'كشف جديد',
      item_group: 'Services',
      standard_rate_egp: 200,
      standard_rate_usd: 5,
      duration_minutes: 30,
      is_active: true,
      service_type: 'consultation',
      is_subscription_package: false,
    },
    {
      id: 'vip_visit',
      item_code: 'vip_visit',
      item_name: 'كشف مميز',
      item_group: 'Services',
      standard_rate_egp: 300,
      standard_rate_usd: 10,
      duration_minutes: 45,
      is_active: true,
      service_type: 'consultation',
      is_subscription_package: false,
    },
  ];

  it('filters services strictly to allowed_service_ids for Dr. Mahmoud', () => {
    const customization = resolveDoctorCustomization(
      mockDefaults.practitionerCustomizations,
      'Mahmoud Mostafa'
    );
    const effective = resolveEffectiveCatalogItems(catalog, customization);
    const available = effective.filter((i) => i.is_available_for_doctor);

    expect(available).toHaveLength(1);
    expect(available[0].id).toBe('new_visit');
    expect(available[0].effective_duration_minutes).toBe(15);
    expect(available[0].effective_rate_egp).toBe(600);
    expect(available[0].has_duration_override).toBe(true);
    expect(available[0].has_rate_override).toBe(true);
  });

  it('allows all services for Dr. Nada but applies her specific overrides', () => {
    const customization = resolveDoctorCustomization(
      mockDefaults.practitionerCustomizations,
      'Dr. Nada Ahmed'
    );
    const effective = resolveEffectiveCatalogItems(catalog, customization);
    const available = effective.filter((i) => i.is_available_for_doctor);

    expect(available).toHaveLength(2);

    const vip = available.find((i) => i.id === 'vip_visit');
    expect(vip?.effective_rate_egp).toBe(800);
    expect(vip?.effective_duration_minutes).toBe(40);
    expect(vip?.has_rate_override).toBe(true);

    const newVisit = available.find((i) => i.id === 'new_visit');
    expect(newVisit?.effective_rate_egp).toBe(200); // Base rate
    expect(newVisit?.effective_duration_minutes).toBe(30); // Base duration
    expect(newVisit?.has_rate_override).toBe(false);
  });

  it('resets selection if changing doctor renders the current service invalid', () => {
    // Current selection is vip_visit (selected under Dr. Nada)
    const currentServiceId = 'vip_visit';

    // Switching to Dr. Mahmoud:
    const mahmoudCustomization = resolveDoctorCustomization(
      mockDefaults.practitionerCustomizations,
      'dr-mahmoud-mostafa'
    );
    const effective = resolveEffectiveCatalogItems(catalog, mahmoudCustomization);
    const isStillAvailable = effective.some(
      (i) => i.id === currentServiceId && i.is_available_for_doctor
    );

    expect(isStillAvailable).toBe(false);

    // Auto-selected replacement should be first available
    const firstAvailable = effective.find((i) => i.is_available_for_doctor);
    expect(firstAvailable?.id).toBe('new_visit');
  });

  it('auto-selects first available service when initial selection is empty (null)', () => {
    const mahmoudCustomization = resolveDoctorCustomization(
      mockDefaults.practitionerCustomizations,
      'dr-mahmoud-mostafa'
    );
    const effective = resolveEffectiveCatalogItems(catalog, mahmoudCustomization);
    const practitionerFiltered = effective.filter((i) => i.is_available_for_doctor);

    const selectedCatalogItemId: string | null = null;
    const isCurrentValid =
      !!selectedCatalogItemId &&
      practitionerFiltered.some(
        (i) => i.id === selectedCatalogItemId && i.is_available_for_doctor
      );

    expect(isCurrentValid).toBe(false);

    const firstAvailable =
      practitionerFiltered.find((i) => i.is_available_for_doctor) ||
      practitionerFiltered[0];
    expect(firstAvailable?.id).toBe('new_visit');
  });
});
