import { describe, it, expect } from 'vitest';
import { extractAssessmentVitals } from '../vitals-extractor';

describe('vitals-extractor', () => {
  it('extracts weight, height, age and computes BMI accurately', () => {
    const questions = [
      { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'وزنك الحالي (كجم)', type: 'NumberInput', value: 82 },
      { id: 'kv37', name: 'طولك كام سنتي متر ؟', type: 'NumberInput', value: 174 },
      { id: 'qg1B5gzqfYsoYd3uQFMup1', name: 'السن', type: 'NumberInput', value: 34 },
      { id: 'q_gender', name: 'الجنس', type: 'MultipleChoice', value: 'أنثى' },
    ];

    const result = extractAssessmentVitals('evu5SnvQzaus', questions);

    expect(result.weightKg).toBe(82);
    expect(result.heightCm).toBe(174);
    expect(result.age).toBe(34);
    expect(result.gender).toBe('Female');
    expect(result.bmi).toBe(27.1); // 82 / (1.74^2) = 27.08 -> 27.1
  });

  it('clamps and ignores out-of-boundary values (EC-06)', () => {
    const questions = [
      { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'وزنك الحالي (كجم)', type: 'NumberInput', value: 450 }, // exceeds max 350
      { id: 'kv37', name: 'طولك كام سنتي متر ؟', type: 'NumberInput', value: 160 },
    ];

    const result = extractAssessmentVitals('evu5SnvQzaus', questions);

    expect(result.weightKg).toBeNull();
    expect(result.heightCm).toBe(160);
    expect(result.bmi).toBeNull();
  });
});
