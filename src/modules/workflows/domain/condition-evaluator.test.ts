import { describe, expect, it } from 'vitest';
import { evaluateConditionRule } from './condition-evaluator';

describe('evaluateConditionRule', () => {
  it('evaluates is_non_empty safely without JS null != "" trap', () => {
    const rule = { is_non_empty: [{ var: 'patientPhone' }] };
    expect(evaluateConditionRule(rule, { patientPhone: null })).toBe(false);
    expect(evaluateConditionRule(rule, { patientPhone: undefined })).toBe(false);
    expect(evaluateConditionRule(rule, { patientPhone: '' })).toBe(false);
    expect(evaluateConditionRule(rule, { patientPhone: '   ' })).toBe(false);
    expect(evaluateConditionRule(rule, { patientPhone: '+201001234567' })).toBe(true);
    expect(evaluateConditionRule(rule, { patientPhone: [] })).toBe(false);
    expect(evaluateConditionRule(rule, { patientPhone: ['a'] })).toBe(true);
  });

  it('evaluates weight_loss goal and compound rules accurately', () => {
    const rule = {
      and: [
        { '==': [{ var: 'primaryGoal' }, 'weight_loss'] },
        { is_non_empty: [{ var: 'patientPhone' }] },
      ],
    };
    expect(
      evaluateConditionRule(rule, { primaryGoal: 'weight_loss', patientPhone: '01001234567' })
    ).toBe(true);
    expect(
      evaluateConditionRule(rule, { primaryGoal: 'maintenance', patientPhone: '01001234567' })
    ).toBe(false);
    expect(
      evaluateConditionRule(rule, { primaryGoal: 'weight_loss', patientPhone: null })
    ).toBe(false);
  });
});
