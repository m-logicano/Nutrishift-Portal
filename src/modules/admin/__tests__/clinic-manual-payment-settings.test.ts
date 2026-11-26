import { describe, it, expect, vi, beforeEach } from 'vitest';
import { updateManualPaymentSettingsAction } from '@/actions/admin';
import type * as ClinicSettingsModule from '../clinic-settings';
import type { ClinicDefaults } from '../clinic-settings.types';

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({
    email: 'admin@nutrishift.com',
    staffRole: 'admin',
  }),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

vi.mock('../clinic-settings', async () => {
  const actual = await vi.importActual<typeof ClinicSettingsModule>('../clinic-settings');
  let currentDefaults = { ...actual.DEFAULT_CLINIC_DEFAULTS };

  return {
    ...actual,
    getClinicDefaults: vi.fn().mockImplementation(async () => currentDefaults),
    updateClinicDefaults: vi
      .fn()
      .mockImplementation(async (updated: Partial<ClinicDefaults>) => {
        currentDefaults = {
          ...currentDefaults,
          ...updated,
        };
        return currentDefaults;
      }),
  };
});

describe('Clinic Manual Payment Settings Action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates manual payment settings successfully with custom channels', async () => {
    const payload = {
      enabled: true,
      channels: [
        {
          id: 'custom_cib',
          type: 'bank_transfer',
          nameAr: 'تحويل بنكي CIB',
          nameEn: 'CIB Bank Transfer',
          accountIdentifier: 'EG1234567890',
          accountHolderName: 'عيادات نوتري شفت',
          instructionsAr: 'قم بالتحويل لحساب CIB',
          instructionsEn: 'Transfer to CIB account',
          active: true,
          displayOrder: 1,
        },
      ],
    };

    const res = await updateManualPaymentSettingsAction(payload);
    expect(res.success).toBe(true);
    if (res.success && res.settings) {
      expect(res.settings.channels).toHaveLength(1);
      expect(res.settings.channels[0].id).toBe('custom_cib');
    }
  });

  it('rejects invalid payload without channels array', async () => {
    const invalid = {
      enabled: true,
      channels: 'not-an-array',
    };

    const res = await updateManualPaymentSettingsAction(invalid);
    expect(res.success).toBe(false);
  });
});
