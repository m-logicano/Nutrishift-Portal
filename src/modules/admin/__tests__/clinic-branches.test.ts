import { describe, it, expect } from 'vitest';
import {
  ClinicBranchSchema,
  ClinicDefaultsSchema,
  getPrimaryBranch,
} from '../clinic-settings';

describe('Clinic Branches & Examination Rooms Schema', () => {
  it('validates a valid physical clinic branch with examination rooms', () => {
    const rawBranch = {
      id: 'br_maadi_01',
      code: 'MDI',
      nameAr: 'فرع المعادي الرئيسي',
      nameEn: 'Maadi Main Branch',
      isPrimary: true,
      isActive: true,
      phone: '+20 100 123 4567',
      addressStreet: 'شارع النصر، المعادي الجديدة',
      city: 'القاهرة',
      state: 'القاهرة',
      googleMapsUrl: 'https://maps.google.com/?q=29.96,31.28',
      workingDays: [0, 1, 2, 3, 4],
      workingHoursStart: '09:00',
      workingHoursEnd: '21:00',
      costCenter: 'Physical Clinic Operations - Maadi - NS',
      examinationRooms: [
        {
          id: 'room_01',
          nameAr: 'عيادة الكشف 1',
          nameEn: 'Consultation Suite 1',
          serviceUnitDocName: 'Clinic Room 1 - Maadi',
          roomType: 'consultation',
          isActive: true,
        },
        {
          id: 'room_inbody',
          nameAr: 'غرفة قياسات InBody',
          roomType: 'inbody',
          isActive: true,
        },
      ],
    };

    const parsed = ClinicBranchSchema.parse(rawBranch);
    expect(parsed.code).toBe('MDI');
    expect(parsed.isPrimary).toBe(true);
    expect(parsed.examinationRooms).toHaveLength(2);
    expect(parsed.examinationRooms[0].roomType).toBe('consultation');
    expect(parsed.examinationRooms[1].roomType).toBe('inbody');
  });

  it('rejects an invalid branch code or missing Arabic name', () => {
    const invalidBranch = {
      id: 'br_bad',
      code: 'M', // Too short (min 2)
      nameAr: '', // Empty
      nameEn: 'Bad Branch',
    };

    const res = ClinicBranchSchema.safeParse(invalidBranch);
    expect(res.success).toBe(false);
  });

  it('provides default primary branch in ClinicDefaultsSchema', () => {
    const defaults = ClinicDefaultsSchema.parse({});
    expect(defaults.branches).toBeDefined();
    expect(defaults.branches.length).toBeGreaterThan(0);
    const primary = defaults.branches.find((b) => b.isPrimary);
    expect(primary).toBeDefined();
    expect(primary?.isPrimary).toBe(true);
  });

  it('fails loud when no branches are configured in defaults', () => {
    expect(() => getPrimaryBranch({ branches: [] })).toThrow(
      'Configuration Error: No physical clinic branches registered in ClinicDefaults.'
    );
  });
});
