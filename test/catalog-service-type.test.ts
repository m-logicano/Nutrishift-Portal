import { resolveServiceType, UnmappedCatalogServiceTypeError } from '@/modules/catalog/service';
import { describe, it, expect, vi } from 'vitest';

describe('resolveServiceType', () => {
  it('returns custom_service_type when set (SSOT from ERPNext)', () => {
    expect(resolveServiceType('anything', 'follow_up')).toBe('follow_up');
    expect(resolveServiceType('SRV-NUTRITION-PLAN', 'package_session')).toBe('package_session');
    expect(resolveServiceType('some_item', 'inbody_scan')).toBe('inbody_scan');
    expect(resolveServiceType('some_item', 'auxiliary')).toBe('auxiliary');
    expect(resolveServiceType('some_item', 'online_nutrition_program')).toBe('online_nutrition_program');
  });

  it('resolves package_session for centralized subscriptionPackageItemCodes when custom_service_type is absent', () => {
    expect(resolveServiceType('SRV-NUTRITION-PLAN', null)).toBe('package_session');
    expect(resolveServiceType('SRV-NUTRI-PLAN-VIP', null)).toBe('package_session');
    expect(resolveServiceType('prod_VGuLP2wWqCwfU4', null)).toBe('package_session');
    expect(resolveServiceType('prod_VGuLKzWMT9TVVE', null)).toBe('package_session');
  });

  it('resolves canonical clinical visits when custom_service_type is absent', () => {
    expect(resolveServiceType('1st_revisit', null)).toBe('follow_up');
    expect(resolveServiceType('2nd_revisit', null)).toBe('follow_up');
    expect(resolveServiceType('new_visit', null)).toBe('consultation');
    expect(resolveServiceType('vip_visit', null)).toBe('consultation');
    expect(resolveServiceType('free_visit', null)).toBe('consultation');
    expect(resolveServiceType('inbody_770', null)).toBe('inbody_scan');
  });

  it('allows overriding known package codes via parameter', () => {
    expect(resolveServiceType('CUSTOM-PKG-01', null, ['CUSTOM-PKG-01'])).toBe('package_session');
  });

  it('FAILS LOUD: throws UnmappedCatalogServiceTypeError and logs console.error when item is unmapped', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => resolveServiceType('unknown-item-xyz', null)).toThrow(UnmappedCatalogServiceTypeError);
    expect(() => resolveServiceType('unknown-item-xyz', null)).toThrow(/unknown-item-xyz/);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('unknown-item-xyz'));
    errorSpy.mockRestore();
  });
});
