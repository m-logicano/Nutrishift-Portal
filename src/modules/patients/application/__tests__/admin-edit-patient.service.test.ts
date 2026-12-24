import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PatientDoc } from '@/lib/erpnext/types';
import {
  PatientEditConflictError,
  PatientNotFoundError,
  PatientStatusForbiddenError,
  updatePatientClinicalByStaff,
  updatePatientIdentityByStaff,
  updatePatientInsuranceByStaff,
  updatePatientNutritionSectionByStaff,
  type AdminEditPatientDeps,
} from '../admin-edit-patient.service';

function makePatient(overrides: Partial<PatientDoc> = {}): PatientDoc {
  return {
    name: 'PAT-100',
    patient_name: 'Mona Hassan',
    customer: 'CUST-100',
    email: 'mona@example.com',
    mobile: '+201012345678',
    country: 'Egypt',
    dob: '1992-04-15',
    sex: 'Female',
    marital_status: 'Single',
    occupation: 'Engineer',
    custom_job_company: 'NutriTech',
    custom_referral_source: 'زيارة مباشرة (Walk-in)',
    status: 'Active',
    custom_subscription_tier: 'vip',
    modified: '2026-11-18 10:00:00.000000',
    custom_insurance_company: 'Bupa',
    custom_insurance_plan: 'Gold',
    custom_insurance_policy_no: 'POL-1',
    custom_insurance_code: 'MEM-1',
    custom_insurance_expiry: '2027-06-30',
    blood_group: 'O+',
    primary_healthcare_practitioner: 'Dr. Amr',
    allergies: 'Peanuts',
    medical_history: 'PCOS',
    custom_eating_behavior_json: JSON.stringify({
      earlyHunger: 'no',
      mealsPerDay: 3,
      hiddenAssessmentKey: 'preserve-me',
    }),
    ...overrides,
  };
}

function makeDeps(patient: PatientDoc | null = makePatient()): {
  deps: AdminEditPatientDeps;
  mocks: {
    findPatientByCode: ReturnType<typeof vi.fn>;
    updatePatientIdentity: ReturnType<typeof vi.fn>;
    updatePatientInsurance: ReturnType<typeof vi.fn>;
    updateClinicalProfile: ReturnType<typeof vi.fn>;
    logAuditFn: ReturnType<typeof vi.fn>;
    syncExternalPatient: ReturnType<typeof vi.fn>;
  };
} {
  const findPatientByCode = vi.fn().mockResolvedValue(patient);
  const updatePatientIdentity = vi.fn().mockImplementation(async (payload) => ({
    ...(patient ?? makePatient()),
    patient_name: payload.patientName,
    mobile: payload.mobile,
    country: payload.country,
    dob: payload.dob,
    sex: payload.sex,
    status: payload.status ?? patient?.status ?? 'Active',
  }));
  const updatePatientInsurance = vi.fn().mockResolvedValue(patient ?? makePatient());
  const updateClinicalProfile = vi.fn().mockResolvedValue(patient ?? makePatient());
  const logAuditFn = vi.fn().mockResolvedValue(undefined);
  const syncExternalPatient = vi.fn().mockResolvedValue({ skipped: false });

  return {
    deps: {
      patientGateway: {
        findPatientByCode,
        updatePatientIdentity,
        updatePatientInsurance,
        updateClinicalProfile,
      },
      logAuditFn,
      syncExternalPatient,
    },
    mocks: {
      findPatientByCode,
      updatePatientIdentity,
      updatePatientInsurance,
      updateClinicalProfile,
      logAuditFn,
      syncExternalPatient,
    },
  };
}

describe('admin-edit-patient.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws PatientNotFoundError when live ERPNext patient does not exist', async () => {
    const { deps } = makeDeps(null);
    await expect(
      updatePatientInsuranceByStaff(
        { email: 'admin@clinic.com', staffRole: 'admin' },
        {
          patientId: 'PAT-MISSING',
          isSelfPay: true,
          insuranceCompany: null,
          insurancePlan: null,
          insurancePolicyNo: null,
          insuranceCode: null,
          insuranceExpiry: null,
        },
        deps
      )
    ).rejects.toThrow(PatientNotFoundError);
  });

  it('throws PatientEditConflictError when expectedModified does not match live document', async () => {
    const { deps, mocks } = makeDeps(makePatient({ modified: '2026-11-18 11:00:00.000000' }));

    await expect(
      updatePatientClinicalByStaff(
        { email: 'doc@clinic.com', staffRole: 'dietitian' },
        {
          patientId: 'PAT-100',
          expectedModified: '2026-11-18 10:00:00.000000',
          primaryHealthcarePractitioner: 'Dr. Amr',
          bloodGroup: 'O+',
          targetWeightKg: 65,
          primaryGoal: null,
          clinicalConditionTags: null,
          allergies: 'Peanuts, Shellfish',
          medicalHistory: 'PCOS',
          medication: null,
          surgicalHistory: null,
          tobaccoCurrentUse: null,
          otherRiskFactors: null,
        },
        deps
      )
    ).rejects.toThrow(PatientEditConflictError);

    expect(mocks.updateClinicalProfile).not.toHaveBeenCalled();
  });

  it('forbids receptionist from changing patient status', async () => {
    const { deps, mocks } = makeDeps(makePatient({ status: 'Active' }));

    await expect(
      updatePatientIdentityByStaff(
        { email: 'desk@clinic.com', staffRole: 'receptionist' },
        {
          patientId: 'PAT-100',
          patientName: 'Mona Hassan',
          mobile: '+201012345678',
          phoneCountry: 'eg',
          country: 'Egypt',
          countryCode: 'EG',
          dob: '1992-04-15',
          sex: 'Female',
          maritalStatus: 'Single',
          occupation: 'Engineer',
          jobCompany: 'NutriTech',
          referralSource: 'زيارة مباشرة (Walk-in)',
          status: 'Disabled',
        },
        deps
      )
    ).rejects.toThrow(PatientStatusForbiddenError);

    expect(mocks.updatePatientIdentity).not.toHaveBeenCalled();
  });

  it('skips ERPNext write and audit when no field actually changed', async () => {
    const { deps, mocks } = makeDeps(makePatient());

    const result = await updatePatientClinicalByStaff(
      { email: 'doc@clinic.com', staffRole: 'dietitian' },
      {
        patientId: 'PAT-100',
        expectedModified: '2026-11-18 10:00:00.000000',
        primaryHealthcarePractitioner: 'Dr. Amr',
        bloodGroup: 'O+',
        targetWeightKg: null,
        primaryGoal: null,
        clinicalConditionTags: null,
        allergies: 'Peanuts',
        medicalHistory: 'PCOS',
        medication: null,
        surgicalHistory: null,
        tobaccoCurrentUse: null,
        otherRiskFactors: null,
      },
      deps
    );

    expect(result.noChanges).toBe(true);
    expect(result.changedFields).toEqual([]);
    expect(mocks.updateClinicalProfile).not.toHaveBeenCalled();
    expect(mocks.logAuditFn).not.toHaveBeenCalled();
  });

  it('logs only field names (zero PHI) and triggers external sync on identity changes', async () => {
    const { deps, mocks } = makeDeps(makePatient());

    const result = await updatePatientIdentityByStaff(
      { email: 'admin@clinic.com', staffRole: 'admin' },
      {
        patientId: 'PAT-100',
        expectedModified: '2026-11-18 10:00:00.000000',
        patientName: 'Mona Hassan Ali',
        mobile: '+201012345678',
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
      },
      deps
    );

    expect(result.noChanges).toBe(false);
    expect(result.changedFields).toEqual(['patient_name', 'marital_status']);
    expect(mocks.updatePatientIdentity).toHaveBeenCalledTimes(1);
    expect(mocks.syncExternalPatient).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'PAT-100',
        eventType: 'patient.updated',
        fullName: 'Mona Hassan Ali',
      })
    );

    const auditPayload = mocks.logAuditFn.mock.calls[0][0];
    expect(auditPayload.metadata).toEqual({
      changedFields: ['patient_name', 'marital_status'],
    });
    expect(JSON.stringify(auditPayload)).not.toContain('Mona Hassan Ali');
    expect(JSON.stringify(auditPayload)).not.toContain('+201012345678');
  });

  it('merges nutrition JSON losslessly (preserving unknown keys) and syncs custom_early_hunger_flag', async () => {
    const { deps, mocks } = makeDeps(makePatient());

    const result = await updatePatientNutritionSectionByStaff(
      { email: 'doc@clinic.com', staffRole: 'dietitian' },
      {
        patientId: 'PAT-100',
        expectedModified: '2026-11-18 10:00:00.000000',
        section: 'eatingBehavior',
        data: {
          earlyHunger: 'yes',
          mealsPerDay: 4,
        },
      },
      deps
    );

    expect(result.noChanges).toBe(false);
    expect(result.changedFields).toContain('eatingBehavior.earlyHunger');
    expect(result.changedFields).toContain('eatingBehavior.mealsPerDay');
    expect(mocks.updateClinicalProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'PAT-100',
        earlyHungerFlag: true,
        eatingBehavior: expect.objectContaining({
          earlyHunger: 'yes',
          mealsPerDay: 4,
          hiddenAssessmentKey: 'preserve-me',
        }),
      })
    );
  });
});
