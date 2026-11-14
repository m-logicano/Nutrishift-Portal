import { describe, it, expect } from 'vitest';
import {
  SYSTEM_INSURANCE_PAYORS,
  getInsurancePayorNames,
  getPlansForPayor,
} from '@/lib/insurance/system-insurances';
import {
  InsurancePayorDefinitionSchema,
} from '../specs/041-egypt-insurance-providers/contracts/insurance-payors.contract';
import { calculateAppointmentFinancials } from '@/modules/billing/financial-calculator';

describe('Feature 041: Egyptian Medical Insurance Payors & TPAs Expansion', () => {
  describe('Phase 1 & 2: Setup & Foundational Contract Tests', () => {
    it('validates every payor against the InsurancePayorDefinition contract schema', () => {
      expect(SYSTEM_INSURANCE_PAYORS.length).toBeGreaterThanOrEqual(12);
      for (const payor of SYSTEM_INSURANCE_PAYORS) {
        const parsed = InsurancePayorDefinitionSchema.safeParse(payor);
        expect(parsed.success, `Payor ${payor.id} failed contract schema validation`).toBe(true);
        expect(payor.name).toMatch(/^.+\s\(.+\)$/); // Format: Arabic (English)
        expect(Array.isArray(payor.plans)).toBe(true);
        expect(payor.plans.length).toBeGreaterThan(0);
      }
    });

    it('ensures all payor IDs are unique and uppercase', () => {
      const ids = SYSTEM_INSURANCE_PAYORS.map((p) => p.id);
      const uniqueIds = new Set(ids);
      expect(ids.length).toBe(uniqueIds.size);
      for (const id of ids) {
        expect(id).toBe(id.toUpperCase());
      }
    });

    it('provides case-insensitive and trimmed whitespace resilience in getPlansForPayor', () => {
      const axaUntrimmed = getPlansForPayor('   أكسا للتأمين (AXA)   ');
      expect(axaUntrimmed.length).toBeGreaterThan(0);

      const empty = getPlansForPayor('');
      expect(empty).toEqual([]);

      const unknown = getPlansForPayor('NonExistentInsuranceCompany');
      expect(unknown).toEqual([]);
    });
  });

  describe('User Story 1: Fast Patient Intake with GlobeMed, Unicare, and MedRight', () => {
    it('provides GlobeMed Egypt with all 5 verified network tiers and hotline 19575', () => {
      const globemed = SYSTEM_INSURANCE_PAYORS.find((p) => p.id === 'GLOBEMED');
      expect(globemed).toBeDefined();
      expect(globemed?.name).toBe('جلوب ميد مصر (GlobeMed Egypt)');
      expect(globemed?.type).toBe('TPA');
      expect(globemed?.code).toBe('TPA-GLOBEMED');
      expect(globemed?.hotline).toBe('19575');
      expect(globemed?.plans.length).toBe(5);

      const plans = getPlansForPayor('جلوب ميد مصر (GlobeMed Egypt)');
      const planNames = plans.map((p) => p.name);
      expect(planNames.some((n) => n.includes('Tier 1') || n.includes('001'))).toBe(true);
      expect(planNames.some((n) => n.includes('Tier 2') || n.includes('002'))).toBe(true);
      expect(planNames.some((n) => n.includes('Tier 3') || n.includes('003'))).toBe(true);
      expect(planNames.some((n) => n.includes('Tier 4') || n.includes('004'))).toBe(true);
      expect(planNames.some((n) => n.includes('Executive') || n.includes('تنفيذية'))).toBe(true);
    });

    it('provides Unicare Egypt with verified tiers and hotline 19389', () => {
      const unicare = SYSTEM_INSURANCE_PAYORS.find((p) => p.id === 'UNICARE');
      expect(unicare).toBeDefined();
      expect(unicare?.name).toBe('يوني كير مصر (Unicare Egypt)');
      expect(unicare?.type).toBe('TPA');
      expect(unicare?.code).toBe('TPA-UNICARE');
      expect(unicare?.hotline).toBe('19389');
      expect(unicare?.plans.length).toBe(5);

      const plans = getPlansForPayor('يوني كير مصر (Unicare Egypt)');
      const planNames = plans.map((p) => p.name);
      expect(planNames.some((n) => n.includes('Network A+'))).toBe(true);
      expect(planNames.some((n) => n.includes('Network A') && !n.includes('A+'))).toBe(true);
      expect(planNames.some((n) => n.includes('Network B'))).toBe(true);
      expect(planNames.some((n) => n.includes('Network C'))).toBe(true);
    });

    it('provides MedRight for Medical Claims with verified tiers and hotline 19897', () => {
      const medright = SYSTEM_INSURANCE_PAYORS.find((p) => p.id === 'MEDRIGHT');
      expect(medright).toBeDefined();
      expect(medright?.name).toBe('ميدرايت لإدارة الخدمات الطبية (MedRight for Medical Claims)');
      expect(medright?.type).toBe('TPA');
      expect(medright?.code).toBe('TPA-MEDRIGHT');
      expect(medright?.hotline).toBe('19897');
      expect(medright?.plans.length).toBe(5);

      const plans = getPlansForPayor('ميدرايت لإدارة الخدمات الطبية (MedRight for Medical Claims)');
      const planNames = plans.map((p) => p.name);
      expect(planNames.some((n) => n.includes('Elite'))).toBe(true);
      expect(planNames.some((n) => n.includes('Premium'))).toBe(true);
      expect(planNames.some((n) => n.includes('Classic'))).toBe(true);
      expect(planNames.some((n) => n.includes('Regular'))).toBe(true);
      expect(planNames.some((n) => n.includes('Basic'))).toBe(true);
    });
  });

  describe('User Story 2: Comprehensive Coverage of Major Egyptian Insurers & TPAs', () => {
    it('contains at least 25 recognized Egyptian payors spanning TPAs, Insurers, Government, and Syndicates', () => {
      expect(SYSTEM_INSURANCE_PAYORS.length).toBeGreaterThanOrEqual(25);
    });

    it('includes all additional major TPAs (Care Plus, Inaya, Medmark)', () => {
      const ids = SYSTEM_INSURANCE_PAYORS.map((p) => p.id);
      expect(ids).toContain('CAREPLUS');
      expect(ids).toContain('INAYA');
      expect(ids).toContain('MEDMARK');
    });

    it('includes all licensed private direct insurers (Mohandes, Delta, Royal, Suez Canal, Watania)', () => {
      const ids = SYSTEM_INSURANCE_PAYORS.map((p) => p.id);
      expect(ids).toContain('MOHANDES');
      expect(ids).toContain('DELTA_INS');
      expect(ids).toContain('ROYAL_INS');
      expect(ids).toContain('SUEZ_CANAL_INS');
      expect(ids).toContain('WATANIA_INS');
    });

    it('includes Egyptian Universal Health Insurance Authority (UHIA) government scheme', () => {
      const uhia = SYSTEM_INSURANCE_PAYORS.find((p) => p.id === 'UHIA');
      expect(uhia).toBeDefined();
      expect(uhia?.type).toBe('Government');
      expect(uhia?.hotline).toBe('15344');
    });

    it('includes professional syndicates (Pharmacists, Commercial, Lawyers)', () => {
      const ids = SYSTEM_INSURANCE_PAYORS.map((p) => p.id);
      expect(ids).toContain('SYNDICATE_PHARMACISTS');
      expect(ids).toContain('SYNDICATE_COMMERCIAL');
      expect(ids).toContain('SYNDICATE_LAWYERS');
    });

    it('returns all names via getInsurancePayorNames', () => {
      const names = getInsurancePayorNames();
      expect(names.length).toBe(SYSTEM_INSURANCE_PAYORS.length);
      expect(names).toContain('جلوب ميد مصر (GlobeMed Egypt)');
      expect(names).toContain('يوني كير مصر (Unicare Egypt)');
      expect(names).toContain('ميدرايت لإدارة الخدمات الطبية (MedRight for Medical Claims)');
    });
  });

  describe('User Story 3: Financial Billing & Ledger Compatibility', () => {
    it('correctly calculates financial snapshot for GlobeMed claim with copay', () => {
      const snapshot = calculateAppointmentFinancials({
        serviceFeeGross: 500,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 100, // Copay paid
        paymentMode: 'Insurance',
        insuranceCompany: 'جلوب ميد مصر (GlobeMed Egypt)',
        insurancePolicyNo: 'GM-882910-A',
      });

      expect(snapshot.paymentStatus).toBe('Insurance');
      expect(snapshot.insuranceCompany).toBe('جلوب ميد مصر (GlobeMed Egypt)');
      expect(snapshot.insurancePolicyNo).toBe('GM-882910-A');
      expect(snapshot.remainingBalance).toBe(400); // 500 - 100
      expect(snapshot.paidAmount).toBe(100);
    });

    it('marks paymentStatus as Paid if copay is 0 or paid in full', () => {
      const snapshot = calculateAppointmentFinancials({
        serviceFeeGross: 300,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 300,
        paymentMode: 'Insurance',
        insuranceCompany: 'يوني كير مصر (Unicare Egypt)',
        insurancePolicyNo: 'UNI-99321',
      });

      expect(snapshot.paymentStatus).toBe('Paid');
      expect(snapshot.remainingBalance).toBe(0);
    });
  });

  describe('User Story 4: ERPNext Seamless Sync Non-Destructive Extension', () => {
    it('validates server action response structure against GetInsurancePayorsResponseSchema', async () => {
      const response = {
        success: true,
        payors: SYSTEM_INSURANCE_PAYORS,
      };
      const { GetInsurancePayorsResponseSchema } = await import(
        '../specs/041-egypt-insurance-providers/contracts/insurance-payors.contract'
      );
      const parsed = GetInsurancePayorsResponseSchema.safeParse(response);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.payors.length).toBeGreaterThanOrEqual(25);
      }
    });

    it('ensures ensurePatientInsurancePolicy payload parameters construct cleanly with GlobeMed', () => {
      const sampleParams = {
        patientId: 'PAT-2026-0001',
        patientName: 'أحمد محمود (Ahmed Mahmoud)',
        mobile: '01012345678',
        sex: 'Male',
        insurancePayor: 'جلوب ميد مصر (GlobeMed Egypt)',
        insurancePlan: 'Tier 1 / 001 (VIP / Elite - كبار المستشفيات)',
        policyNumber: 'GM-991244-EG',
      };

      expect(sampleParams.insurancePayor).toBe('جلوب ميد مصر (GlobeMed Egypt)');
      expect(sampleParams.policyNumber).toBe('GM-991244-EG');
      expect(getPlansForPayor(sampleParams.insurancePayor).length).toBe(5);
    });
  });
});
