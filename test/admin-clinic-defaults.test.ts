import { describe, it, expect } from 'vitest';
import {
  ClinicDefaultsSchema,
  DEFAULT_CLINIC_DEFAULTS,
  getPrimaryBranch,
  type ClinicDefaults,
} from '@/modules/admin/clinic-settings';

describe('Admin Clinic Defaults & JSON Config', () => {
  it('validates default clinic settings correctly with physical branches', () => {
    const parsed = ClinicDefaultsSchema.parse({});

    expect(parsed.defaultAppointmentDurationMinutes).toBe(30);
    expect(parsed.bufferMinutes).toBe(0);
    expect(parsed.branches).toBeDefined();
    expect(parsed.branches.length).toBeGreaterThan(0);
    const primary = getPrimaryBranch(parsed);
    expect(primary.isPrimary).toBe(true);
    expect(parsed.defaultCurrency).toBe('EGP');
    expect(parsed.consultationFees.initialEGP).toBe(500);
    expect(parsed.consultationFees.followUpEGP).toBe(350);
    expect(parsed.consultationFees.vipEGP).toBe(1000);
    expect(parsed.activePractitioners.length).toBeGreaterThan(0);
    expect(parsed.documentCategories).toContain('Diet Plan');
  });

  it('allows overriding specific clinic fields while retaining defaults', () => {
    const customConfig = {
      branches: [
        {
          id: 'br_zayed',
          code: 'ZAY',
          nameAr: 'NutriShift Sheikh Zayed',
          nameEn: 'Sheikh Zayed Branch',
          isPrimary: true,
          isActive: true,
          phone: '',
          addressStreet: '',
          city: 'Giza',
          state: 'Giza',
          workingDays: [0, 1, 2, 3, 4],
          workingHoursStart: '10:00',
          workingHoursEnd: '22:00',
          examinationRooms: [],
        },
      ],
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

    const primary = getPrimaryBranch(merged);
    expect(primary.nameAr).toBe('NutriShift Sheikh Zayed');
    expect(merged.defaultAppointmentDurationMinutes).toBe(45);
    expect(merged.bufferMinutes).toBe(15);
    expect(merged.consultationFees.initialEGP).toBe(600);
    // Unmodified defaults must be preserved
    expect(merged.defaultCurrency).toBe('EGP');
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

    const activeList = config.activePractitioners.filter((p) => p.active !== false);
    expect(activeList.length).toBe(2);
    expect(activeList.map((p) => p.id)).toEqual(['doc-1', 'doc-3']);
  });

  it('formats custom clinic operating window string', () => {
    const config: ClinicDefaults = {
      ...DEFAULT_CLINIC_DEFAULTS,
      workingHoursStart: '10:00',
      workingHoursEnd: '22:00',
    };

    const timeWindow = `${config.workingHoursStart} - ${config.workingHoursEnd}`;
    expect(timeWindow).toBe('10:00 - 22:00');
  });
});
