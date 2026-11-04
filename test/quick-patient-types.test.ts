import { describe, it, expect } from 'vitest';
import {
  CreateWalkInPatientInputSchema,
  PatientDocSchema,
  type CreateWalkInPatientInput,
} from '@/lib/erpnext/types';

describe('Quick Patient Registration Types & Schemas', () => {
  it('validates standard walk-in patient input with defaults', () => {
    const rawInput = {
      patientName: 'سارة أحمد محمد',
      phone: '01012345678',
    };

    const parsed = CreateWalkInPatientInputSchema.parse(rawInput);
    expect(parsed.patientName).toBe('سارة أحمد محمد');
    expect(parsed.phone).toBe('01012345678');
    expect(parsed.sex).toBe('Female'); // Pre-selected default
  });

  it('validates comprehensive input with age, address, and insurance', () => {
    const fullInput: CreateWalkInPatientInput = {
      patientName: 'مريم محمود',
      phone: '01123456789',
      phoneCountry: 'eg',
      country: 'Egypt',
      countryCode: 'EG',
      email: 'mariam@example.com',
      sex: 'Female',
      age: 28,
      dob: '1998-04-15',
      governorate: 'القاهرة',
      city: 'مدينة نصر',
      address: 'شارع عباس العقاد',
      insuranceCompany: 'أكسا للتأمين (AXA)',
      insurancePolicyNo: 'POL-998822',
      insuranceCode: 'GRP-104',
      insurancePlan: 'Class A (Gold)',
      insuranceExpiry: '2027-12-31',
      jobCompany: 'Vodafone Egypt',
      referralSource: 'فيسبوك / انستجرام',
    };

    const parsed = CreateWalkInPatientInputSchema.parse(fullInput);
    expect(parsed.age).toBe(28);
    expect(parsed.insuranceCompany).toBe('أكسا للتأمين (AXA)');
    expect(parsed.insurancePolicyNo).toBe('POL-998822');
    expect(parsed.sex).toBe('Female');
  });

  it('rejects invalid or empty names and invalid phone numbers', () => {
    expect(() =>
      CreateWalkInPatientInputSchema.parse({
        patientName: '',
        phone: '01012345678',
      })
    ).toThrow();

    expect(() =>
      CreateWalkInPatientInputSchema.parse({
        patientName: 'نور علي',
        phone: '123', // too short
      })
    ).toThrow();
  });

  it('validates PatientDocSchema with custom insurance and demographic fields', () => {
    const patientDoc = {
      name: 'PAT-0099',
      patient_name: 'سارة أحمد',
      sex: 'Female',
      dob: '1998-04-15',
      country: 'Egypt',
      custom_insurance_company: 'AXA',
      custom_insurance_policy_no: 'POL-998822',
      custom_insurance_plan: 'Gold',
      custom_insurance_expiry: '2027-12-31',
      status: 'Active',
      custom_subscription_tier: 'free',
    };

    const parsed = PatientDocSchema.parse(patientDoc);
    expect(parsed.sex).toBe('Female');
    expect(parsed.custom_insurance_company).toBe('AXA');
    expect(parsed.custom_insurance_policy_no).toBe('POL-998822');
  });
});
