import { describe, it, expect } from 'vitest';
import {
  evaluateClinicalActions,
  resolveTargetSection,
  filterActionsForSection,
} from '../evaluate-clinical-actions.service';
import { BASELINE_CLINICAL_ACTION_RULES } from '@/config/clinical-actions';
import type { PatientClinicalProfile } from '@/config/clinical-profile';
import type { ClinicalActionRule } from '../../domain/clinical-action.types';

describe('evaluateClinicalActions', () => {
  const baselineRules = BASELINE_CLINICAL_ACTION_RULES.map((r) => ({
    ...r,
    createdAt: '2026-11-18 12:00:00',
    updatedAt: '2026-11-18 12:00:00',
  })) as ClinicalActionRule[];

  const baseProfile: PatientClinicalProfile = {
    patientId: 'PAT-2026-00008',
    patientName: 'Ahmed Mostafa',
    medicalHistory: null,
    medications: null,
    allergies: null,
    surgicalHistory: null,
    tobaccoCurrentUse: null,
    occupation: null,
    otherRiskFactors: null,
    maritalStatus: null,
    clinicalConditionTags: [],
    earlyHungerFlag: false,
    targetWeightKg: null,
    eatingBehavior: { earlyHunger: 'no' },
    dietaryPreferences: { breadlessMealsFeasible: [] },
    weightHistory: {},
    lifestyleActivity: { exercisesRegularly: false },
    familyHistory: { familyHasChronicDiseases: false },
    extraFields: {},
  };

  it('triggers early hunger volumetric protocol when eatingBehavior.earlyHunger is yes', () => {
    const profile: PatientClinicalProfile = {
      ...baseProfile,
      earlyHungerFlag: true,
      eatingBehavior: {
        earlyHunger: 'yes',
      },
    };

    const actions = evaluateClinicalActions(profile, baselineRules);
    const volumetricAction = actions.find((a) => a.matchedCondition === 'EARLY_HUNGER');
    expect(volumetricAction).toBeDefined();
    expect(volumetricAction?.actionType).toBe('dietary_protocol');
    expect(volumetricAction?.dietaryTags).toContain('volumetric');
  });

  it('triggers underweight high-caloric-density protocol when BMI < 18.5', () => {
    const profile: PatientClinicalProfile = {
      ...baseProfile,
      latestVitals: {
        weightKg: 45,
        heightCm: 165,
        bmi: 16.5,
      },
    };

    const actions = evaluateClinicalActions(profile, baselineRules);
    const underweightAction = actions.find((a) => a.matchedCondition === 'UNDERWEIGHT');
    expect(underweightAction).toBeDefined();
    expect(underweightAction?.actionType).toBe('caloric_density');
    expect(underweightAction?.dietaryTags).toContain('high-caloric-density');
  });

  it('triggers Low-FODMAP protocol when clinicalConditionTags contains IBS', () => {
    const profile: PatientClinicalProfile = {
      ...baseProfile,
      clinicalConditionTags: ['Renal', 'IBS', 'Hypertension'],
    };

    const actions = evaluateClinicalActions(profile, baselineRules);
    const ibsAction = actions.find((a) => a.matchedCondition === 'IBS');
    expect(ibsAction).toBeDefined();
    expect(ibsAction?.actionType).toBe('dietary_protocol');
    expect(ibsAction?.dietaryTags).toContain('low-fodmap');
  });

  it('triggers strict allergen exclusion when allergies field is truthy', () => {
    const profile: PatientClinicalProfile = {
      ...baseProfile,
      allergies: 'Peanuts, Shellfish',
    };

    const actions = evaluateClinicalActions(profile, baselineRules);
    const allergyAction = actions.find((a) => a.matchedCondition === 'ALLERGIES');
    expect(allergyAction).toBeDefined();
    expect(allergyAction?.severity).toBe('critical');
    expect(allergyAction?.actionType).toBe('allergen_exclusion');
  });

  it('correctly ranks critical actions ahead of advisory actions', () => {
    const profile: PatientClinicalProfile = {
      ...baseProfile,
      allergies: 'Gluten',
      eatingBehavior: {
        earlyHunger: 'yes',
        emotionalEating: 'لما بزعل باكل',
      },
    };

    const actions = evaluateClinicalActions(profile, baselineRules);
    expect(actions.length).toBeGreaterThanOrEqual(2);
    expect(actions[0].severity).toBe('critical');
  });

  describe('Section Resolution & Filtering (US2)', () => {
    it('resolves correct targetSection for baseline rules', () => {
      const earlyHungerRule = baselineRules.find((r) => r.id === 'rule-early-hunger-volumetric');
      expect(earlyHungerRule).toBeDefined();
      expect(resolveTargetSection(earlyHungerRule!)).toBe('eatingBehavior');

      const underweightRule = baselineRules.find((r) => r.id === 'rule-underweight-caloric-density');
      expect(underweightRule).toBeDefined();
      expect(resolveTargetSection(underweightRule!)).toBe('weightHistory');

      const ibsRule = baselineRules.find((r) => r.id === 'rule-ibs-low-fodmap');
      expect(ibsRule).toBeDefined();
      expect(resolveTargetSection(ibsRule!)).toBe('clinical');

      const allergyRule = baselineRules.find((r) => r.id === 'rule-active-allergies-exclusion');
      expect(allergyRule).toBeDefined();
      expect(resolveTargetSection(allergyRule!)).toBe('clinical');

      const emotionalRule = baselineRules.find((r) => r.id === 'rule-emotional-eating-support');
      expect(emotionalRule).toBeDefined();
      expect(resolveTargetSection(emotionalRule!)).toBe('eatingBehavior');

      const neatRule = baselineRules.find((r) => r.id === 'rule-sedentary-neat-elevation');
      expect(neatRule).toBeDefined();
      expect(resolveTargetSection(neatRule!)).toBe('lifestyleActivity');
    });

    it('filters actions accurately per medical section from evaluated actions pool', () => {
      const complexProfile: PatientClinicalProfile = {
        ...baseProfile,
        allergies: 'Tree Nuts',
        clinicalConditionTags: ['IBS'],
        earlyHungerFlag: true,
        eatingBehavior: {
          earlyHunger: 'yes',
          emotionalEating: 'stress snacking',
        },
        lifestyleActivity: {
          dailyActivityLevel: 'خامل ومكتبي',
          exercisesRegularly: false,
        },
      };

      const allActions = evaluateClinicalActions(complexProfile, baselineRules);

      // Verify every action has targetSection assigned
      for (const act of allActions) {
        expect(act.targetSection).toBeDefined();
      }

      const clinicalActions = filterActionsForSection(allActions, 'clinical');
      expect(clinicalActions.length).toBe(2); // Allergies + IBS
      expect(clinicalActions.map((a) => a.matchedCondition)).toEqual(
        expect.arrayContaining(['ALLERGIES', 'IBS'])
      );

      const eatingActions = filterActionsForSection(allActions, 'eatingBehavior');
      expect(eatingActions.length).toBe(2); // Volumetric + Emotional
      expect(eatingActions.map((a) => a.matchedCondition)).toEqual(
        expect.arrayContaining(['EARLY_HUNGER', 'EMOTIONAL_EATING'])
      );

      const lifestyleActions = filterActionsForSection(allActions, 'lifestyleActivity');
      expect(lifestyleActions.length).toBe(1); // NEAT elevation
      expect(lifestyleActions[0].matchedCondition).toBe('SEDENTARY');

      const dietaryActions = filterActionsForSection(allActions, 'dietaryPreferences');
      expect(dietaryActions.length).toBe(0);

      const weightActions = filterActionsForSection(allActions, 'weightHistory');
      expect(weightActions.length).toBe(0);

      const familyActions = filterActionsForSection(allActions, 'familyHistory');
      expect(familyActions.length).toBe(0);
    });
  });
});
