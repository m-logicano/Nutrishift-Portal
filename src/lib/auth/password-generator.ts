import { evaluatePasswordStrength } from './password-strength';
import { USER_PROVISIONING_CONFIG } from '@/config/staff-management';

const UPPERCASE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE_CHARS = 'abcdefghijkmnpqrstuvwxyz';
const DIGIT_CHARS = '23456789';
const SYMBOL_CHARS = '!@#$%^&*-_';
const ALL_SAFE_CHARS = `${UPPERCASE_CHARS}${LOWERCASE_CHARS}${DIGIT_CHARS}${SYMBOL_CHARS}`;
const MAX_GENERATION_ATTEMPTS = 25;

function pickSecureIndex(maxExclusive: number): number {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0] ?? 0;
  } while (value >= limit);
  return value % maxExclusive;
}

function pickChar(pool: string): string {
  return pool.charAt(pickSecureIndex(pool.length));
}

function shuffleChars(chars: string[]): string {
  for (let i = chars.length - 1; i > 0; i--) {
    const j = pickSecureIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j]!;
    chars[j] = tmp!;
  }
  return chars.join('');
}

/**
 * Generates a cryptographically random password guaranteed to pass Frappe/ERPNext
 * strength rules (`evaluatePasswordStrength`) and exclude personal tokens.
 */
export function generateStrongPortalPassword(context?: { email?: string; name?: string }): string {
  const targetLength = Math.max(12, USER_PROVISIONING_CONFIG.generatedPasswordLength);

  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
    const chars = [
      pickChar(UPPERCASE_CHARS),
      pickChar(UPPERCASE_CHARS),
      pickChar(LOWERCASE_CHARS),
      pickChar(LOWERCASE_CHARS),
      pickChar(DIGIT_CHARS),
      pickChar(DIGIT_CHARS),
      pickChar(SYMBOL_CHARS),
      pickChar(SYMBOL_CHARS),
    ];

    while (chars.length < targetLength) {
      chars.push(pickChar(ALL_SAFE_CHARS));
    }

    const candidate = shuffleChars(chars);
    if (evaluatePasswordStrength(candidate, context).isAcceptable) {
      return candidate;
    }
  }

  throw new Error('[PasswordGenerator] Failed to generate a compliant password within bounded attempts');
}
