import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getPatientClinicalProfile } from '../get-patient-clinical-profile.service';
import * as erpnextServices from '@/lib/erpnext/services';
import type { PatientDoc, VitalSignsDoc } from '@/lib/erpnext/types';

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: vi.fn(),
  getPatientVitalSigns: vi.fn(),
}));

describe('getPatientClinicalProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null if patientId is empty or not found', async () => {
    vi.mocked(erpnextServices.getPatientProfile).mockResolvedValueOnce(null);
    const profile = await getPatientClinicalProfile('INVALID_PAT');
    expect(profile).toBeNull();
  });

  it('correctly hydrides patient with grouped JSON sections, condition tags, and vitals', async () => {
    const mockPatient: PatientDoc = {
      name: 'PAT-2026-00008',
      patient_name: 'Ahmed Mostafa',
      status: 'Active',
      medical_history: 'Kidney issues',
      medication: 'Erastapex trio',
      allergies: 'Peanuts',
      custom_clinical_condition_tags: 'IBS, Renal, Anemia',
      custom_early_hunger_flag: 1,
      custom_target_weight_kg: 85,
      custom_eating_behavior_json: JSON.stringify({
        earlyHunger: 'yes',
        mealsPerDay: 5,
        waterLitersPerDay: 4,
        sweetsOrSavory: 'savory',
      }),
      custom_dietary_preferences_json: JSON.stringify({
        breadlessMealsFeasible: ['بيض بالخضار', 'لحمة وسلطة'],
      }),
      custom_weight_history_json: JSON.stringify({
        childhoodWeightTrend: 'نحيف',
        highestWeightKg: 115,
        lowestWeightKg: 50,
      }),
      custom_lifestyle_activity_json: JSON.stringify({
        exercisesRegularly: true,
        exerciseFrequencyPerWeek: 4,
        dailyActivityLevel: 'قليل الحركة',
      }),
      custom_family_clinical_history_json: JSON.stringify({
        familyHasChronicDiseases: true,
        familyWeightTrend: 'سمين',
      }),
      custom_subscription_tier: 'free',
    };

    const mockVitals: VitalSignsDoc[] = [
      {
        name: 'VITAL-001',
        patient: 'PAT-2026-00008',
        signs_date: '2026-11-17',
        weight: 105,
        height: 175,
        bmi: 34.3,
        bmi_class: 'Obesity Class I',
      },
    ];

    vi.mocked(erpnextServices.getPatientProfile).mockResolvedValueOnce(mockPatient);
    vi.mocked(erpnextServices.getPatientVitalSigns).mockResolvedValueOnce(mockVitals);

    const profile = await getPatientClinicalProfile('PAT-2026-00008');
    expect(profile).not.toBeNull();
    expect(profile?.patientId).toBe('PAT-2026-00008');
    expect(profile?.clinicalConditionTags).toEqual(['IBS', 'Renal', 'Anemia']);
    expect(profile?.earlyHungerFlag).toBe(true);
    expect(profile?.targetWeightKg).toBe(85);
    expect(profile?.eatingBehavior.earlyHunger).toBe('yes');
    expect(profile?.eatingBehavior.mealsPerDay).toBe(5);
    expect(profile?.dietaryPreferences.breadlessMealsFeasible).toContain('لحمة وسلطة');
    expect(profile?.weightHistory.highestWeightKg).toBe(115);
    expect(profile?.lifestyleActivity.exercisesRegularly).toBe(true);
    expect(profile?.latestVitals?.bmi).toBe(34.3);
  });

  it('gracefully handles corrupted or missing JSON fields with default schema shapes', async () => {
    const mockPatient: PatientDoc = {
      name: 'PAT-0001',
      patient_name: 'Corrupted Test',
      status: 'Active',
      custom_subscription_tier: 'free',
      custom_eating_behavior_json: 'NOT_VALID_JSON{[[[',
      custom_lifestyle_activity_json: null,
    };

    vi.mocked(erpnextServices.getPatientProfile).mockResolvedValueOnce(mockPatient);
    vi.mocked(erpnextServices.getPatientVitalSigns).mockResolvedValueOnce([]);

    const profile = await getPatientClinicalProfile('PAT-0001');
    expect(profile).not.toBeNull();
    expect(profile?.eatingBehavior.earlyHunger).toBe('unknown');
    expect(profile?.lifestyleActivity.exercisesRegularly).toBe(false);
  });
});
