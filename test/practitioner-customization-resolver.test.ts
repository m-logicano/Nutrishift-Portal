import { describe, it, expect } from 'vitest';
import {
  normalizePractitionerKey,
  resolveDoctorCustomization,
  resolveEffectiveCatalogItems,
} from '@/modules/catalog/domain/practitioner-customization-resolver';
import type { DoctorCustomization } from '@/modules/catalog/domain/catalog.types';
import type { CatalogItem } from '@/modules/catalog/types';

describe('Practitioner Customization Resolver & Unicode Normalization (Feature 051)', () => {
  const mockCustomizations: Record<string, DoctorCustomization> = {
    'Mahmoud Mostafa': {
      practitioner_id: 'Mahmoud Mostafa',
      allowed_service_ids: ['new_visit'],
      allowed_package_ids: [],
      service_overrides: {
        new_visit: {
          custom_duration_minutes: 15,
          custom_rate_egp: 200,
          is_available: true,
        },
      },
      package_overrides: {},
      buffer_minutes: 0,
    },
  };

  const mockActivePractitioners = [
    {
      id: 'Mahmoud Mostafa',
      name: 'د. محمود مصطفى',
    },
  ];

  it('normalizes Latin practitioner IDs and slugs properly', () => {
    expect(normalizePractitionerKey('Mahmoud Mostafa')).toBe('mahmoudmostafa');
    expect(normalizePractitionerKey('dr-mahmoud-mostafa')).toBe('mahmoudmostafa');
    expect(normalizePractitionerKey('doc_mahmoud_mostafa')).toBe('mahmoudmostafa');
    expect(normalizePractitionerKey('doctor.mahmoud.mostafa')).toBe('mahmoudmostafa');
  });

  it('normalizes Arabic practitioner names without discarding Arabic Unicode characters', () => {
    const normalized = normalizePractitionerKey('د. محمود مصطفى');
    expect(normalized).toBe('محمودمصطفى');
    expect(normalizePractitionerKey('دكتور محمود مصطفى')).toBe('محمودمصطفى');
    expect(normalizePractitionerKey('طبيب محمود مصطفى')).toBe('محمودمصطفى');
  });

  it('resolves doctor customization when given exact ID', () => {
    const res = resolveDoctorCustomization(mockCustomizations, 'Mahmoud Mostafa');
    expect(res).toBeDefined();
    expect(res?.practitioner_id).toBe('Mahmoud Mostafa');
    expect(res?.service_overrides?.['new_visit']?.custom_rate_egp).toBe(200);
    expect(res?.service_overrides?.['new_visit']?.custom_duration_minutes).toBe(15);
  });

  it('resolves doctor customization when given Arabic name via active practitioners mapping', () => {
    const res = resolveDoctorCustomization(
      mockCustomizations,
      'د. محمود مصطفى',
      mockActivePractitioners
    );
    expect(res).toBeDefined();
    expect(res?.practitioner_id).toBe('Mahmoud Mostafa');
    expect(res?.service_overrides?.['new_visit']?.custom_rate_egp).toBe(200);
    expect(res?.service_overrides?.['new_visit']?.custom_duration_minutes).toBe(15);
  });

  it('projects effective catalog items with custom doctor rate 200 and duration 15', () => {
    const catalogItems: CatalogItem[] = [
      {
        id: 'new_visit',
        item_code: 'new_visit',
        item_name: 'كشف تغذية',
        item_group: 'Services',
        service_type: 'consultation',
        standard_rate_egp: 500, // catalog base rate is 500
        standard_rate_usd: 10,
        duration_minutes: 30,   // catalog base duration is 30
        is_active: true,
        is_subscription_package: false,
      },
    ];

    const effective = resolveEffectiveCatalogItems(
      catalogItems,
      mockCustomizations['Mahmoud Mostafa']
    );

    expect(effective).toHaveLength(1);
    expect(effective[0].effective_rate_egp).toBe(200);           // doctor override 200
    expect(effective[0].effective_duration_minutes).toBe(15);   // doctor override 15
    expect(effective[0].has_rate_override).toBe(true);
    expect(effective[0].has_duration_override).toBe(true);
    expect(effective[0].is_available_for_doctor).toBe(true);
  });
});
