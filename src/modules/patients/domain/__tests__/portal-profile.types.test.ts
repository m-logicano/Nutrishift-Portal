import { describe, it, expect } from 'vitest';
import {
  createUpdatePortalProfileSchema,
  createChangePortalPasswordSchema,
  isValidPortalBirthDate,
  PortalProfileSnapshotSchema,
} from '../portal-profile.types';

describe('portal-profile domain schemas', () => {
  it('validates a complete PortalProfileSnapshot', () => {
    const parsed = PortalProfileSnapshotSchema.parse({
      kind: 'patient',
      email: 'patient@example.com',
      customerId: 'CUST-001',
      patientId: 'PAT-2026-00001',
      fullName: 'سارة أحمد',
      mobile: '+201012345678',
      country: 'Egypt',
      countryCode: 'EG',
      governorate: 'القاهرة',
      city: 'مدينة نصر',
      addressLine1: '10 شارع عباس العقاد',
      addressDocName: 'سارة أحمد - Home-Personal',
      dob: '1994-05-12',
      sex: 'Female',
      bloodGroup: 'O+',
      maritalStatus: 'Married',
      occupation: 'مهندسة',
      status: 'Active',
    });

    expect(parsed.patientId).toBe('PAT-2026-00001');
    expect(parsed.bloodGroup).toBe('O+');
  });

  it('accepts valid Egyptian mobile and strips control characters in address', () => {
    const schema = createUpdatePortalProfileSchema('ar');
    const result = schema.safeParse({
      fullName: 'أحمد محمد',
      mobile: '01012345678',
      phoneCountry: 'eg',
      country: 'Egypt',
      countryCode: 'EG',
      governorate: 'القاهرة\u0007',
      city: 'المعادي',
      addressLine1: 'شارع 9',
      dob: '1990-01-15',
      sex: 'Male',
      bloodGroup: 'A+',
      maritalStatus: 'Single',
      occupation: 'طبيب',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.governorate).toBe('القاهرة');
    }
  });

  it('rejects invalid phone number and future birth date with localized errors', () => {
    const schema = createUpdatePortalProfileSchema('en');
    const result = schema.safeParse({
      fullName: 'Sara Ali',
      mobile: '1234',
      phoneCountry: 'eg',
      country: 'Egypt',
      countryCode: 'EG',
      dob: '2099-01-01',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path[0]);
      expect(paths).toContain('mobile');
      expect(paths).toContain('dob');
    }
  });

  it('validates calendar dates strictly in isValidPortalBirthDate', () => {
    expect(isValidPortalBirthDate('1995-02-28')).toBe(true);
    expect(isValidPortalBirthDate('1995-02-31')).toBe(false);
    expect(isValidPortalBirthDate('2099-05-01')).toBe(false);
  });

  it('rejects weak, matching, or mismatched passwords in ChangePortalPasswordSchema', () => {
    const schema = createChangePortalPasswordSchema('en', {
      email: 'sara@example.com',
      name: 'Sara',
    });

    const samePass = schema.safeParse({
      currentPassword: 'StrongPass9!',
      newPassword: 'StrongPass9!',
      confirmPassword: 'StrongPass9!',
    });
    expect(samePass.success).toBe(false);

    const weakPass = schema.safeParse({
      currentPassword: 'OldPassword9!',
      newPassword: 'sara1234',
      confirmPassword: 'sara1234',
    });
    expect(weakPass.success).toBe(false);

    const valid = schema.safeParse({
      currentPassword: 'OldPassword9!',
      newPassword: 'MyClinicSecure#2026',
      confirmPassword: 'MyClinicSecure#2026',
    });
    expect(valid.success).toBe(true);
  });
});
