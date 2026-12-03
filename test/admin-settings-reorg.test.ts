import { describe, it, expect, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  ClinicDefaultsSchema,
  ClinicProfileSchema,
  BookingPoliciesSchema,
  CurrencySettingsSchema,
} from '@/modules/admin/clinic-settings';

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: vi.fn((fn) => fn),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({ email: 'admin@nutrishift.com', staffRole: 'admin', role: 'admin' }),
}));

vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    ping: vi.fn().mockResolvedValue('PONG'),
  },
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: vi.fn().mockResolvedValue([]),
    post: vi.fn().mockResolvedValue({}),
    put: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue({}),
}));

describe('Feature 030: Clinic Settings Reorganization & Domain Schemas', () => {
  it('validates ClinicProfileSchema with complete Arabic and English defaults', () => {
    const profile = ClinicProfileSchema.parse({});
    expect(profile.nameAr).toBe('عيادات نوتري شيفت التخصصية');
    expect(profile.nameEn).toBe('NutriShift Specialized Clinics');
    expect(profile.phone).toBe('+20 100 000 0000');
    expect(profile.email).toBe('info@nutrishift.com');
    expect(profile.city).toBe('القاهرة');
  });

  it('validates BookingPoliciesSchema with safe slot, cancellation, and channel lead-time defaults', () => {
    const policies = BookingPoliciesSchema.parse({});
    expect(policies.defaultDurationMinutes).toBe(30);
    expect(policies.slotIntervalMinutes).toBe(30);
    expect(policies.cancellationCutoffHours).toBe(12);
    expect(policies.reschedulingCutoffHours).toBe(6);
    expect(policies.slotHoldTimeoutMinutes).toBe(15);
    expect(policies.autoConfirmOnlineBookings).toBe(true);
    expect(policies.leadTimeMinutesByChannel).toEqual({
      staff: 0,
      patient_portal: 30,
      public: 30,
    });
    expect(policies.intakeDefaults.defaultSex).toBe('Other');
  });

  it('enforces integer bounds (0..1440) and legacy hydration on leadTimeMinutesByChannel', () => {
    const hydrated = BookingPoliciesSchema.parse({
      cancellationCutoffHours: 24,
    });
    expect(hydrated.leadTimeMinutesByChannel).toEqual({
      staff: 0,
      patient_portal: 30,
      public: 30,
    });

    expect(() =>
      BookingPoliciesSchema.parse({
        leadTimeMinutesByChannel: { staff: -1, patient_portal: 30, public: 30 },
      })
    ).toThrow();

    expect(() =>
      BookingPoliciesSchema.parse({
        leadTimeMinutesByChannel: { staff: 0, patient_portal: 1441, public: 30 },
      })
    ).toThrow();

    expect(() =>
      BookingPoliciesSchema.parse({
        leadTimeMinutesByChannel: { staff: 0, patient_portal: 30, public: 15.5 },
      })
    ).toThrow();
  });

  it('preserves sibling leadTimeMinutesByChannel values and revalidates booking paths in updateBookingPoliciesAction', async () => {
    const { redis } = await import('@/lib/redis/client');
    const { revalidatePath } = await import('next/cache');
    const { updateBookingPoliciesAction } = await import('@/actions/admin');

    const seededDefaults = ClinicDefaultsSchema.parse({
      bookingPolicies: {
        leadTimeMinutesByChannel: {
          staff: 5,
          patient_portal: 45,
          public: 60,
        },
      },
    });
    vi.mocked(redis.get).mockResolvedValueOnce(JSON.stringify(seededDefaults));
    vi.mocked(redis.get).mockResolvedValueOnce(JSON.stringify(seededDefaults));

    const res = await updateBookingPoliciesAction({
      leadTimeMinutesByChannel: { staff: 10 },
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.policies.leadTimeMinutesByChannel).toEqual({
        staff: 10,
        patient_portal: 45,
        public: 60,
      });
    }
    expect(revalidatePath).toHaveBeenCalledWith('/admin/settings/booking-policies');
    expect(revalidatePath).toHaveBeenCalledWith('/admin/appointments');
    expect(revalidatePath).toHaveBeenCalledWith('/appointments');
    expect(revalidatePath).toHaveBeenCalledWith('/book');
  });

  it('validates CurrencySettingsSchema with base currency and FX rates', () => {
    const currency = CurrencySettingsSchema.parse({});
    expect(currency.baseCurrency).toBe('EGP');
    expect(currency.supportedCurrencies).toContain('USD');
    expect(currency.supportedCurrencies).toContain('SAR');
    expect(currency.fxRates.USD).toBe(50);
  });

  it('ensures ClinicDefaultsSchema parses extended domain fields non-destructively', () => {
    const defaults = ClinicDefaultsSchema.parse({});
    expect(defaults.clinicProfile).toBeDefined();
    expect(defaults.bookingPolicies).toBeDefined();
    expect(defaults.currencySettings).toBeDefined();
    expect(defaults.queueTimingSettings).toBeDefined();
    expect(defaults.publicQueueDisplaySettings).toBeDefined();
  });

  it('verifies SettingsNavTabs includes all 3 domain groups and 10 nested views', () => {
    const navCode = fs.readFileSync(
      path.resolve(__dirname, '../src/components/admin/settings/SettingsNavTabs.tsx'),
      'utf-8'
    );
    expect(navCode).toContain('/admin/settings/general');
    expect(navCode).toContain('/admin/settings/queue-display');
    expect(navCode).toContain('/admin/settings/booking-policies');
    expect(navCode).toContain('/admin/settings/currencies');
    expect(navCode).toContain('/admin/settings/privileges');
    expect(navCode).toContain('/admin/settings/staff');
    expect(navCode).toContain('/admin/settings/holidays');
    expect(navCode).toContain('/admin/settings/audit');
    expect(navCode).toContain('/admin/settings/integrations');
    expect(navCode).toContain('/admin/settings/system');
  });

  it('verifies AdminSidebar submenu reflects categorized sub-routes', () => {
    const sidebarCode = fs.readFileSync(
      path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'),
      'utf-8'
    );
    expect(sidebarCode).toContain('/admin/settings/general');
    expect(sidebarCode).toContain('/admin/settings/queue-display');
    expect(sidebarCode).toContain('/admin/settings/booking-policies');
    expect(sidebarCode).toContain('/admin/settings/currencies');
    expect(sidebarCode).toContain('/admin/settings/integrations');
    expect(sidebarCode).toContain('/admin/settings/system');
  });

  it('verifies getActiveSettingsSection resolves the correct domain group by route', async () => {
    const { getActiveSettingsSection } = await import(
      '@/components/admin/settings/SettingsNavTabs'
    );
    expect(getActiveSettingsSection('/admin/settings/staff').groupKey).toBe('staff');
    expect(getActiveSettingsSection('/admin/settings/privileges').groupKey).toBe('staff');
    expect(getActiveSettingsSection('/admin/settings/holidays').groupKey).toBe('staff');
    expect(getActiveSettingsSection('/admin/settings/general').groupKey).toBe('facility');
    expect(getActiveSettingsSection('/admin/settings/queue-display').groupKey).toBe('facility');
    expect(getActiveSettingsSection('/admin/settings/audit').groupKey).toBe('security');
    expect(getActiveSettingsSection('/admin/settings/integrations').groupKey).toBe('security');
    expect(getActiveSettingsSection('/admin/settings/system').groupKey).toBe('security');
  });
});
