import { describe, expect, it } from 'vitest';
import {
  AdminUpdateNutritionSectionSchema,
  createAdminUpdateClinicalSchema,
  createAdminUpdateIdentitySchema,
  createAdminUpdateInsuranceSchema,
} from '../admin-patient-edit.types';

describe('admin-patient-edit Zod schemas', () => {
  describe('createAdminUpdateIdentitySchema', () => {
    it('accepts valid identity edits with Egyptian mobile and ISO birth date', () => {
      const schema = createAdminUpdateIdentitySchema('en');
      const result = schema.safeParse({
        patientId: 'PAT-001',
        expectedModified: '2026-11-18 10:00:00',
        patientName: '  Mona Hassan  ',
        mobile: '201012345678',
        phoneCountry: 'eg',
        country: 'Egypt',
        countryCode: 'EG',
        dob: '1992-04-15',
        sex: 'Female',
        maritalStatus: 'Married',
        occupation: 'Engineer',
        jobCompany: 'NutriTech',
        referralSource: 'زيارة مباشرة (Walk-in)',
        status: 'Active',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.patientName).toBe('Mona Hassan');
        expect(result.data.dob).toBe('1992-04-15');
        expect(result.data.sex).toBe('Female');
      }
    });

    it('rejects invalid future DOB and invalid phone numbers with localized errors', () => {
      const schema = createAdminUpdateIdentitySchema('en');
      const result = schema.safeParse({
        patientId: 'PAT-001',
        patientName: 'Mona Hassan',
        mobile: '123',
        phoneCountry: 'eg',
        dob: '2099-01-01',
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        const fields = result.error.issues.map((i) => i.path[0]);
        expect(fields).toContain('dob');
        expect(fields).toContain('mobile');
      }
    });

    it('normalizes empty optional strings to null so cleared fields persist cleanly', () => {
      const schema = createAdminUpdateIdentitySchema('ar');
      const result = schema.safeParse({
        patientId: 'PAT-001',
        patientName: 'منى حسن',
        mobile: '',
        dob: '',
        sex: '',
        maritalStatus: '',
        occupation: '   ',
        jobCompany: '',
        referralSource: '',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.dob).toBeNull();
        expect(result.data.sex).toBeNull();
        expect(result.data.maritalStatus).toBeNull();
        expect(result.data.occupation).toBeNull();
      }
    });
  });

  describe('createAdminUpdateInsuranceSchema', () => {
    it('requires insuranceCompany when isSelfPay is false', () => {
      const schema = createAdminUpdateInsuranceSchema('en');
      const result = schema.safeParse({
        patientId: 'PAT-001',
        isSelfPay: false,
        insuranceCompany: '',
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toEqual(['insuranceCompany']);
      }
    });

    it('clears all 5 insurance fields to null when isSelfPay is true', () => {
      const schema = createAdminUpdateInsuranceSchema('en');
      const result = schema.safeParse({
        patientId: 'PAT-001',
        isSelfPay: true,
        insuranceCompany: 'Bupa',
        insurancePlan: 'Gold',
        insurancePolicyNo: 'POL-123',
        insuranceCode: 'MEM-1',
        insuranceExpiry: '2027-06-30',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.insuranceCompany).toBeNull();
        expect(result.data.insurancePlan).toBeNull();
        expect(result.data.insurancePolicyNo).toBeNull();
        expect(result.data.insuranceCode).toBeNull();
        expect(result.data.insuranceExpiry).toBeNull();
      }
    });
  });

  describe('createAdminUpdateClinicalSchema', () => {
    it('converts empty targetWeightKg to null and deduplicates comma-separated condition tags', () => {
      const schema = createAdminUpdateClinicalSchema('en');
      const result = schema.safeParse({
        patientId: 'PAT-001',
        bloodGroup: 'O+',
        targetWeightKg: '',
        clinicalConditionTags: 'PCOS, IBS, PCOS,  ',
        allergies: 'Peanuts',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.targetWeightKg).toBeNull();
        expect(result.data.clinicalConditionTags).toBe('PCOS, IBS');
        expect(result.data.bloodGroup).toBe('O+');
      }
    });

    it('rejects out-of-range targetWeightKg', () => {
      const schema = createAdminUpdateClinicalSchema('en');
      const result = schema.safeParse({
        patientId: 'PAT-001',
        targetWeightKg: '999',
      });

      expect(result.success).toBe(false);
    });
  });

  describe('AdminUpdateNutritionSectionSchema', () => {
    it('parses eatingBehavior with numeric string coercion and empty string cleanup', () => {
      const result = AdminUpdateNutritionSectionSchema.safeParse({
        patientId: 'PAT-001',
        section: 'eatingBehavior',
        data: {
          earlyHunger: 'yes',
          mealsPerDay: '3',
          waterLitersPerDay: '2.5',
          caffeineCupsPerDay: '',
          sweetsOrSavory: 'sweets',
        },
      });

      expect(result.success).toBe(true);
      if (result.success && result.data.section === 'eatingBehavior') {
        expect(result.data.data.mealsPerDay).toBe(3);
        expect(result.data.data.waterLitersPerDay).toBe(2.5);
        expect(result.data.data.caffeineCupsPerDay).toBeUndefined();
      }
    });

    it('splits comma-separated breadlessMealsFeasible into deduplicated array', () => {
      const result = AdminUpdateNutritionSectionSchema.safeParse({
        patientId: 'PAT-001',
        section: 'dietaryPreferences',
        data: {
          breadlessMealsFeasible: 'Breakfast, Dinner, Breakfast',
          favoriteVegetables: 'Broccoli',
        },
      });

      expect(result.success).toBe(true);
      if (result.success && result.data.section === 'dietaryPreferences') {
        expect(result.data.data.breadlessMealsFeasible).toEqual(['Breakfast', 'Dinner']);
      }
    });
  });
});
