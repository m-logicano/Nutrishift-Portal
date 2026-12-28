import { USER_PROVISIONING_CONFIG } from '@/config/staff-management';
import { normalizePhoneDual } from './phone-normalizer';

/**
 * Returns true when an email address uses Nutrishift's synthetic portal placeholder domain
 * (`@portal.nutri-shift.com`).
 */
export function isSyntheticPortalEmail(email: string | null | undefined): boolean {
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return false;
  return clean.endsWith(USER_PROVISIONING_CONFIG.syntheticEmailDomain);
}

/**
 * Builds a canonical, deterministic synthetic portal email from a phone number using
 * E.164 digits (e.g., `01012345678` or `+201012345678` -> `201012345678@portal.nutri-shift.com`).
 * Returns an empty string when no digits are available.
 */
export function buildSyntheticPortalEmail(phone: string): string {
  const raw = (phone || '').trim();
  if (!raw) return '';
  const { digitsOnly } = normalizePhoneDual(raw);
  const digits = digitsOnly || raw.replace(/\D/g, '');
  if (!digits) return '';
  return `${digits}${USER_PROVISIONING_CONFIG.syntheticEmailDomain}`;
}

/**
 * Returns all plausible legacy and canonical synthetic portal emails for a phone number
 * so lookups catch both E.164 (`2010...@...`) and legacy local (`010...@...`) formats.
 */
export function buildSyntheticPortalEmailCandidates(phone: string): string[] {
  const raw = (phone || '').trim();
  if (!raw) return [];
  const { digitsOnly, rawLocal } = normalizePhoneDual(raw);
  const rawDigits = raw.replace(/\D/g, '');
  const domain = USER_PROVISIONING_CONFIG.syntheticEmailDomain;
  const digitVariants = Array.from(
    new Set([digitsOnly, rawLocal.replace(/\D/g, ''), rawDigits].filter((d) => d.length >= 8))
  );
  return digitVariants.map((digits) => `${digits}${domain}`);
}
