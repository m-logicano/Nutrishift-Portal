import { describe, it, expect } from 'vitest';
import {
  AssessmentPrerequisitesBlockedError,
  collectOmittedUrlKeysForModality,
  evaluateFormPrerequisites,
} from '../evaluate-prerequisites';
import type { InternalFormSchemaDefinition } from '../assessment.types';

const PRIMARY_SCHEMA: InternalFormSchemaDefinition = {
  sections: [],
  dispatchRequirements: {
    rules: [
      {
        modalities: ['physical-clinic'],
        requiredKeys: ['weightKg', 'heightCm'],
        omitUrlKeys: ['weightKg', 'heightCm', 'bmi'],
        blockDispatch: true,
        holdAiAnalysisIfMissing: true,
      },
    ],
  },
};

describe('evaluateFormPrerequisites', () => {
  it('blocks physical-clinic dispatch when weightKg and heightCm are missing', () => {
    const res = evaluateFormPrerequisites({
      formSchema: PRIMARY_SCHEMA,
      modality: 'physical-clinic',
      prefill: {
        patientCode: 'PAT-1',
        appointmentId: 'APT-1',
        vitals: { age: 30, gender: 'Male' },
      },
    });

    expect(res.satisfied).toBe(false);
    expect(res.blockDispatch).toBe(true);
    expect(res.holdAiAnalysisIfMissing).toBe(true);
    expect(res.missingKeys).toEqual(['weightKg', 'heightCm']);
    expect(res.omitUrlKeys).toEqual(['weightKg', 'heightCm', 'bmi']);
  });

  it('passes physical-clinic dispatch once weightKg and heightCm are present', () => {
    const res = evaluateFormPrerequisites({
      formSchema: PRIMARY_SCHEMA,
      modality: 'physical-clinic',
      prefill: {
        patientCode: 'PAT-1',
        appointmentId: 'APT-1',
        vitals: { weightKg: 82, heightCm: 176, age: 30, gender: 'Male' },
      },
    });

    expect(res.satisfied).toBe(true);
    expect(res.missingKeys).toEqual([]);
  });

  it('does not block online-care or unassigned modalities when rule only targets physical-clinic', () => {
    const online = evaluateFormPrerequisites({
      formSchema: PRIMARY_SCHEMA,
      modality: 'online-care',
      prefill: { patientCode: 'PAT-1', vitals: null },
    });
    const unassigned = evaluateFormPrerequisites({
      formSchema: PRIMARY_SCHEMA,
      modality: 'unassigned',
      prefill: { patientCode: 'PAT-1', vitals: null },
    });

    expect(online.satisfied).toBe(true);
    expect(online.missingKeys).toEqual([]);
    expect(unassigned.satisfied).toBe(true);
    expect(unassigned.omitUrlKeys).toEqual([]);
  });

  it('passes when formSchema has no dispatchRequirements (independent forms)', () => {
    const res = evaluateFormPrerequisites({
      formSchema: { sections: [] },
      modality: 'physical-clinic',
      prefill: { patientCode: 'PAT-1', vitals: null },
    });

    expect(res.satisfied).toBe(true);
    expect(res.blockDispatch).toBe(false);
  });

  it('collectOmittedUrlKeysForModality returns omitUrlKeys strictly for matching modality', () => {
    expect(Array.from(collectOmittedUrlKeysForModality(PRIMARY_SCHEMA, 'physical-clinic'))).toEqual([
      'weightKg',
      'heightCm',
      'bmi',
    ]);
    expect(Array.from(collectOmittedUrlKeysForModality(PRIMARY_SCHEMA, 'online-care'))).toEqual([]);
  });

  it('formats AssessmentPrerequisitesBlockedError with structured metadata', () => {
    const err = new AssessmentPrerequisitesBlockedError('evu5SnvQzaus', 'physical-clinic', [
      'weightKg',
      'heightCm',
    ]);
    expect(err.name).toBe('AssessmentPrerequisitesBlockedError');
    expect(err.formId).toBe('evu5SnvQzaus');
    expect(err.missingKeys).toEqual(['weightKg', 'heightCm']);
  });
});
