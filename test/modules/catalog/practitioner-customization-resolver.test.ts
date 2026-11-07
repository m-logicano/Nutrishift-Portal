import { describe, it, expect } from 'vitest';
import type { CatalogItem } from '@/modules/catalog/types';
import type { DoctorCustomization } from '@/modules/catalog/domain/catalog.types';
import {
  resolveDoctorCustomization,
  resolveEffectiveCatalogItems,
  normalizePractitionerKey,
} from '@/modules/catalog/domain/practitioner-customization-resolver';

describe('Practitioner Customization Resolver', () => {
  const mockCustomizations: Record<string, DoctorCustomization> = {
    'Mahmoud Mostafa': {
      practitioner_id: 'Mahmoud Mostafa',
      allowed_service_ids: ['new_visit', 'SRV-COUNSELING'],
      allowed_package_ids: [],
      service_overrides: {
        new_visit: {
          custom_duration_minutes: 15,
          custom_rate_egp: 600,
          custom_rate_usd: 12,
          is_available: true,
        },
        vip_visit: {
          custom_duration_minutes: 20,
          custom_rate_egp: 900,
          is_available: false, // Disabled for this doctor
        },
      },
      package_overrides: {},
      buffer_minutes: 5,
    },
    'Dr. Nada Ahmed': {
      practitioner_id: 'Dr. Nada Ahmed',
      allowed_service_ids: [],
      allowed_package_ids: [],
      service_overrides: {},
      package_overrides: {},
      buffer_minutes: 0,
    },
  };

  const mockCatalogItems: CatalogItem[] = [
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
    {
      id: '1st_revisit',
      item_code: '1st_revisit',
      item_name: 'إعادة كشف',
      item_group: 'Services',
      standard_rate_egp: 50,
      standard_rate_usd: 2,
      duration_minutes: 20,
      is_active: true,
      service_type: 'follow_up',
      is_subscription_package: false,
    },
    {
      id: 'SRV-COUNSELING',
      item_code: 'SRV-COUNSELING',
      item_name: 'استشارة تغذية',
      item_group: 'Services',
      standard_rate_egp: 500,
      standard_rate_usd: 15,
      duration_minutes: 45,
      is_active: true,
      service_type: 'consultation',
      is_subscription_package: false,
    },
  ];

  describe('normalizePractitionerKey', () => {
    it('normalizes various doctor ID formats consistently', () => {
      expect(normalizePractitionerKey('Mahmoud Mostafa')).toBe('mahmoudmostafa');
      expect(normalizePractitionerKey('dr-mahmoud-mostafa')).toBe('mahmoudmostafa');
      expect(normalizePractitionerKey('Dr. Mahmoud Mostafa')).toBe('mahmoudmostafa');
      expect(normalizePractitionerKey('doctor_mahmoud_mostafa')).toBe('mahmoudmostafa');
      expect(normalizePractitionerKey('  dr. nada ahmed  ')).toBe('nadaahmed');
    });
  });

  describe('resolveDoctorCustomization', () => {
    it('resolves by exact document ID match', () => {
      const res = resolveDoctorCustomization(mockCustomizations, 'Mahmoud Mostafa');
      expect(res).toBeDefined();
      expect(res?.practitioner_id).toBe('Mahmoud Mostafa');
      expect(res?.buffer_minutes).toBe(5);
    });

    it('resolves by slugified or prefixed ID match (dr-mahmoud-mostafa)', () => {
      const res = resolveDoctorCustomization(mockCustomizations, 'dr-mahmoud-mostafa');
      expect(res).toBeDefined();
      expect(res?.practitioner_id).toBe('Mahmoud Mostafa');
    });

    it('resolves by case-insensitive name match', () => {
      const res = resolveDoctorCustomization(mockCustomizations, 'mahmoud mostafa');
      expect(res).toBeDefined();
      expect(res?.practitioner_id).toBe('Mahmoud Mostafa');
    });

    it('returns undefined for non-existent doctor ID', () => {
      const res = resolveDoctorCustomization(mockCustomizations, 'unknown-doctor');
      expect(res).toBeUndefined();
    });

    it('handles undefined or empty customizations map safely without throwing', () => {
      expect(resolveDoctorCustomization(undefined, 'Mahmoud Mostafa')).toBeUndefined();
      expect(resolveDoctorCustomization({}, 'Mahmoud Mostafa')).toBeUndefined();
      expect(resolveDoctorCustomization(mockCustomizations, '')).toBeUndefined();
    });
  });

  describe('resolveEffectiveCatalogItems', () => {
    it('returns all active items with base values when doctor has no customizations', () => {
      const effective = resolveEffectiveCatalogItems(mockCatalogItems, undefined);
      expect(effective).toHaveLength(mockCatalogItems.length);
      const newVisit = effective.find((i) => i.id === 'new_visit');
      expect(newVisit?.effective_rate_egp).toBe(200);
      expect(newVisit?.effective_duration_minutes).toBe(30);
      expect(newVisit?.has_rate_override).toBe(false);
      expect(newVisit?.has_duration_override).toBe(false);
      expect(newVisit?.is_available_for_doctor).toBe(true);
    });

    it('filters services strictly by allowed_service_ids when specified', () => {
      const customization = mockCustomizations['Mahmoud Mostafa'];
      const effective = resolveEffectiveCatalogItems(mockCatalogItems, customization);

      // Only 'new_visit' and 'SRV-COUNSELING' should be available
      const availableItems = effective.filter((i) => i.is_available_for_doctor);
      const availableIds = availableItems.map((i) => i.id);

      expect(availableIds).toContain('new_visit');
      expect(availableIds).toContain('SRV-COUNSELING');
      expect(availableIds).not.toContain('vip_visit');
      expect(availableIds).not.toContain('1st_revisit');
    });

    it('applies custom rate and duration overrides', () => {
      const customization = mockCustomizations['Mahmoud Mostafa'];
      const effective = resolveEffectiveCatalogItems(mockCatalogItems, customization);

      const newVisit = effective.find((i) => i.id === 'new_visit');
      expect(newVisit).toBeDefined();
      expect(newVisit?.effective_rate_egp).toBe(600);
      expect(newVisit?.effective_rate_usd).toBe(12);
      expect(newVisit?.effective_duration_minutes).toBe(15);
      expect(newVisit?.base_duration_minutes).toBe(30);
      expect(newVisit?.base_rate_egp).toBe(200);
      expect(newVisit?.has_rate_override).toBe(true);
      expect(newVisit?.has_duration_override).toBe(true);
    });

    it('marks service unavailable if is_available is false in overrides', () => {
      const customization: DoctorCustomization = {
        practitioner_id: 'Test Doctor',
        allowed_service_ids: [], // all allowed
        allowed_package_ids: [],
        service_overrides: {
          vip_visit: {
            is_available: false,
          },
        },
        package_overrides: {},
        buffer_minutes: 0,
      };

      const effective = resolveEffectiveCatalogItems(mockCatalogItems, customization);
      const vip = effective.find((i) => i.id === 'vip_visit');
      expect(vip?.is_available_for_doctor).toBe(false);

      const newVisit = effective.find((i) => i.id === 'new_visit');
      expect(newVisit?.is_available_for_doctor).toBe(true);
    });
  });
});
