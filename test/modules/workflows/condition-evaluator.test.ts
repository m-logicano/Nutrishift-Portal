import { describe, it, expect } from 'vitest';
import { evaluateConditionRule } from '@/modules/workflows/domain/condition-evaluator';

describe('Safe Condition Evaluator (Deterministic AST / No eval)', () => {
  it('should evaluate equality and inequality rules', () => {
    const context = {
      user: { branch: 'Downtown', age: 25 },
    };

    expect(
      evaluateConditionRule({ '==': [{ var: 'user.branch' }, 'Downtown'] }, context)
    ).toBe(true);

    expect(
      evaluateConditionRule({ '==': [{ var: 'user.branch' }, 'Zayed'] }, context)
    ).toBe(false);

    expect(
      evaluateConditionRule({ '!=': [{ var: 'user.branch' }, 'Alexandria'] }, context)
    ).toBe(true);
  });

  it('should evaluate numerical comparisons (> , >= , < , <=)', () => {
    const context = { score: 85, threshold: 50 };

    expect(evaluateConditionRule({ '>': [{ var: 'score' }, 80] }, context)).toBe(true);
    expect(evaluateConditionRule({ '<=': [{ var: 'score' }, 80] }, context)).toBe(false);
    expect(evaluateConditionRule({ '>=': [{ var: 'score' }, { var: 'threshold' }] }, context)).toBe(
      true
    );
  });

  it('should evaluate boolean operators (and, or, not)', () => {
    const context = {
      role: 'patient',
      active: true,
      visits: 0,
    };

    expect(
      evaluateConditionRule(
        {
          and: [
            { '==': [{ var: 'role' }, 'patient'] },
            { '==': [{ var: 'active' }, true] },
            { '==': [{ var: 'visits' }, 0] },
          ],
        },
        context
      )
    ).toBe(true);

    expect(
      evaluateConditionRule(
        {
          or: [
            { '==': [{ var: 'role' }, 'doctor'] },
            { '==': [{ var: 'visits' }, 0] },
          ],
        },
        context
      )
    ).toBe(true);

    expect(
      evaluateConditionRule(
        {
          '!': [{ var: 'active' }],
        },
        context
      )
    ).toBe(false);
  });

  it('should safely return false when property does not exist in context', () => {
    const context = { user: {} };
    expect(
      evaluateConditionRule({ '==': [{ var: 'user.unknown.prop' }, 'value'] }, context)
    ).toBe(false);
  });
});
