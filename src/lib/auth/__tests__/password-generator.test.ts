import { describe, it, expect } from 'vitest';
import { evaluatePasswordStrength } from '../password-strength';
import { generateStrongPortalPassword } from '../password-generator';

describe('generateStrongPortalPassword', () => {
  it('generates passwords that always satisfy evaluatePasswordStrength without personal or banned tokens', () => {
    for (let i = 0; i < 20; i++) {
      const password = generateStrongPortalPassword({
        email: 'dr.ahmed@nutri-shift.com',
        name: 'Ahmed Hassan',
      });

      expect(password.length).toBeGreaterThanOrEqual(14);
      const strength = evaluatePasswordStrength(password, {
        email: 'dr.ahmed@nutri-shift.com',
        name: 'Ahmed Hassan',
      });
      expect(strength.isAcceptable).toBe(true);
      expect(strength.level).toBe('strong');
    }
  });
});
