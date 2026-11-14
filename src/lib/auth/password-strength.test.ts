import { describe, it, expect } from 'vitest';
import { evaluatePasswordStrength } from './password-strength';

describe('evaluatePasswordStrength', () => {
  it('returns empty for blank password', () => {
    const res = evaluatePasswordStrength('');
    expect(res.level).toBe('empty');
    expect(res.score).toBe(0);
    expect(res.isAcceptable).toBe(false);
  });

  it('rejects sequential numeric passwords like 12345678', () => {
    const res = evaluatePasswordStrength('Abcd123456');
    expect(res.checks.noSequence).toBe(false);
    expect(res.isAcceptable).toBe(false);
  });

  it('rejects repeated characters like aaaa1111', () => {
    const res = evaluatePasswordStrength('aaaa9824');
    expect(res.checks.noSequence).toBe(false);
    expect(res.isAcceptable).toBe(false);
  });

  it('rejects passwords containing email prefix or banned tokens', () => {
    const res = evaluatePasswordStrength('mahmoud9482!', { email: 'mahmoud.imp@yahoo.com' });
    expect(res.checks.noPersonalInfo).toBe(false);
    expect(res.isAcceptable).toBe(false);
  });

  it('accepts strong non-sequential alphanumeric passwords', () => {
    const res = evaluatePasswordStrength('Ntr#8492kLp!');
    expect(res.checks.minLength).toBe(true);
    expect(res.checks.hasLetterAndDigit).toBe(true);
    expect(res.checks.noSequence).toBe(true);
    expect(res.checks.noPersonalInfo).toBe(true);
    expect(res.level).toBe('strong');
    expect(res.isAcceptable).toBe(true);
  });
});
