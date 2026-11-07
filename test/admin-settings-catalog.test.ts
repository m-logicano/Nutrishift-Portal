import { describe, it, expect, vi } from 'vitest';

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: vi.fn((fn) => fn),
}));

vi.mock('@/modules/admin/clinic-settings', () => ({
  updateClinicDefaults: vi.fn().mockResolvedValue({}),
  getClinicDefaults: vi.fn().mockResolvedValue({
    catalogConfig: { allowedItemGroups: [], excludedItemGroups: [], subscriptionPackageItemCodes: [] },
    practitionerServices: {},
    practitionerPricing: {},
  }),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({ email: 'admin@nutrishift.com', staffRole: 'admin', role: 'admin' }),
}));

describe('updateCatalogConfigAction', () => {
  it('calls updateClinicDefaults with catalogConfig partial', async () => {
    const { updateCatalogConfigAction } = await import('@/actions/admin');
    const { updateClinicDefaults } = await import('@/modules/admin/clinic-settings');

    await updateCatalogConfigAction({
      allowedItemGroups: ['Services'],
      excludedItemGroups: ['Products'],
      subscriptionPackageItemCodes: ['prod_123'],
    });

    expect(updateClinicDefaults).toHaveBeenCalledWith(
      expect.objectContaining({
        catalogConfig: expect.objectContaining({
          allowedItemGroups: ['Services'],
          excludedItemGroups: ['Products'],
          subscriptionPackageItemCodes: ['prod_123'],
        }),
      }),
      expect.any(Object)
    );
  }, 15000);
});
