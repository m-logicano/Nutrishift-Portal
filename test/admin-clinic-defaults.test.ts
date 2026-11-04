import { describe, it, expect } from 'vitest';
import {
  ClinicDefaultsSchema,
  DEFAULT_CLINIC_DEFAULTS,
  type ClinicDefaults,
} from '@/modules/admin/clinic-settings';

describe('Admin Clinic Defaults & JSON Config', () => {
  it('validates default clinic settings correctly with all fallback fields', () => {
    const parsed = ClinicDefaultsSchema.parse({});

    expect(parsed.defaultAppointmentDurationMinutes).toBe(30);
    expect(parsed.bufferMinutes).toBe(0);
    expect(parsed.defaultClinicBranch).toBe('NutriShift Main Clinic');
    expect(parsed.defaultCurrency).toBe('EGP');
    expect(parsed.workingHoursStart).toBe('09:00');
    expect(parsed.workingHoursEnd).toBe('21:00');
    expect(parsed.consultationFees.initialEGP).toBe(500);
    expect(parsed.consultationFees.followUpEGP).toBe(350);
    expect(parsed.consultationFees.vipEGP).toBe(1000);
    expect(parsed.activePractitioners.length).toBeGreaterThan(0);
    expect(parsed.documentCategories).toContain('Diet Plan');
  });

  it('allows overriding specific clinic fields while retaining defaults', () => {
    const customConfig = {
      defaultClinicBranch: 'NutriShift Sheikh Zayed',
      defaultAppointmentDurationMinutes: 45,
      bufferMinutes: 15,
      consultationFees: {
        initialEGP: 600,
        followUpEGP: 400,
        vipEGP: 1200,
      },
    };

    const merged = ClinicDefaultsSchema.parse({
      ...DEFAULT_CLINIC_DEFAULTS,
      ...customConfig,
    });

    expect(merged.defaultClinicBranch).toBe('NutriShift Sheikh Zayed');
    expect(merged.defaultAppointmentDurationMinutes).toBe(45);
    expect(merged.bufferMinutes).toBe(15);
    expect(merged.consultationFees.initialEGP).toBe(600);
    // Unmodified defaults must be preserved
    expect(merged.defaultCurrency).toBe('EGP');
    expect(merged.workingHoursStart).toBe('09:00');
  });

  it('filters active practitioners correctly for appointment desks', () => {
    const config: ClinicDefaults = {
      ...DEFAULT_CLINIC_DEFAULTS,
      activePractitioners: [
        { id: 'doc-1', name: 'Dr. A', specialty: 'Nutrition', active: true },
        { id: 'doc-2', name: 'Dr. B', specialty: 'Pediatric', active: false },
        { id: 'doc-3', name: 'Dr. C', specialty: 'Bariatric', active: true },
      ],
    };

    const activeList = config.activePractitioners.filter((p) => p.active);
    expect(activeList.length).toBe(2);
    expect(activeList.map((p) => p.id)).toEqual(['doc-1', 'doc-3']);
  });

  it('correctly validates working days array', () => {
    const valid = ClinicDefaultsSchema.safeParse({
      workingDays: [0, 1, 2, 3, 4],
    });
    expect(valid.success).toBe(true);

    const invalid = ClinicDefaultsSchema.safeParse({
      workingDays: 'Sunday to Thursday',
    });
    expect(invalid.success).toBe(false);
  });
});
