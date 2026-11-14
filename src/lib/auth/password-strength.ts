import { AUTH_CONFIG } from '@/config/auth';

export type PasswordStrengthLevel = 'empty' | 'weak' | 'fair' | 'good' | 'strong';

export interface PasswordChecks {
  readonly minLength: boolean;
  readonly hasLetterAndDigit: boolean;
  readonly noSequence: boolean;
  readonly noPersonalInfo: boolean;
}

export interface PasswordStrengthResult {
  readonly level: PasswordStrengthLevel;
  readonly score: 0 | 1 | 2 | 3 | 4;
  readonly checks: PasswordChecks;
  readonly isAcceptable: boolean;
}

function hasWeakSequenceOrRepeat(lower: string): boolean {
  if (/(.)\1{2,}/.test(lower)) return true;
  return AUTH_CONFIG.password.weakSequences.some((seq) => lower.includes(seq));
}

function extractPersonalTokens(email?: string, name?: string): string[] {
  const emailLocal = (email || '').split('@')[0]?.trim().toLowerCase() || '';
  const nameRaw = (name || '').trim().toLowerCase();
  const combined = `${emailLocal} ${nameRaw}`;
  return combined.split(/[\s._-]+/).filter((part) => part.length >= 3);
}

function containsBannedOrPersonalToken(lower: string, email?: string, name?: string): boolean {
  if (AUTH_CONFIG.password.commonBannedTokens.some((token) => lower.includes(token))) {
    return true;
  }
  return extractPersonalTokens(email, name).some((token) => lower.includes(token));
}

function computeScore(checks: PasswordChecks, password: string): 0 | 1 | 2 | 3 | 4 {
  if (!password) return 0;
  let points = 0;
  if (checks.minLength) points += 1;
  if (checks.hasLetterAndDigit) points += 1;
  if (checks.noSequence && checks.noPersonalInfo) points += 1;
  if (password.length >= 12 && /[^A-Za-z0-9]/.test(password)) points += 1;
  return Math.min(4, Math.max(1, points)) as 0 | 1 | 2 | 3 | 4;
}

const SCORE_LEVEL_MAP: Record<0 | 1 | 2 | 3 | 4, PasswordStrengthLevel> = {
  0: 'empty',
  1: 'weak',
  2: 'fair',
  3: 'good',
  4: 'strong',
};

/**
 * Evaluates password strength against Frappe/ERPNext compatibility requirements
 * to guide users before submission and prevent HTTP 417 rejections.
 */
export function evaluatePasswordStrength(
  password: string,
  context?: { email?: string; name?: string }
): PasswordStrengthResult {
  if (!password) {
    return {
      level: 'empty',
      score: 0,
      checks: { minLength: false, hasLetterAndDigit: false, noSequence: false, noPersonalInfo: true },
      isAcceptable: false,
    };
  }

  const lower = password.toLowerCase();
  const checks: PasswordChecks = {
    minLength: password.length >= AUTH_CONFIG.password.minLength,
    hasLetterAndDigit: /[a-zA-Z\u0600-\u06FF]/.test(password) && /\d/.test(password),
    noSequence: !hasWeakSequenceOrRepeat(lower),
    noPersonalInfo: !containsBannedOrPersonalToken(lower, context?.email, context?.name),
  };

  const score = computeScore(checks, password);
  const isAcceptable = checks.minLength && checks.hasLetterAndDigit && checks.noSequence && checks.noPersonalInfo;

  return {
    level: SCORE_LEVEL_MAP[score],
    score,
    checks,
    isAcceptable,
  };
}
