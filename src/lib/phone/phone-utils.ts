/**
 * Centralized Phone Normalization Utilities
 * Single Source of Truth adhering to Principle II (No Hardcoded Values)
 */

import { WHATSAPP_CONFIG } from '@/config/communications';

const EGYPTIAN_MOBILE_REGEX = /^201[0125]\d{8}$/;
const MIN_PHONE_DIGITS = 8;
const MAX_PHONE_DIGITS = 15;

/**
 * Normalizes any phone number into an international E.164 format without the leading '+'
 * specifically formatted for wa.me URL query targets (e.g., "201012345678").
 *
 * Handles:
 * - Local Egyptian: "01012345678" -> "201012345678"
 * - Country-coded Egyptian: "201012345678" or "+201012345678" -> "201012345678"
 * - Double-zero prefix: "00201012345678" -> "201012345678"
 * - Missing leading zero: "1012345678" -> "201012345678"
 * - International numbers (8-15 digits): returns stripped digits
 *
 * Returns null if the phone is null, undefined, empty, or fails validation.
 */
export function toWhatsAppE164(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;

  const digits = rawPhone.replace(/\D/g, '');
  if (!digits || digits.length < MIN_PHONE_DIGITS || digits.length > MAX_PHONE_DIGITS) {
    return null;
  }

  // Handle leading 00 international prefix (e.g., 002010...)
  let normalized = digits;
  if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  }

  // Standard Egyptian local format with leading 0 (01XXXXXXXXX - 11 digits)
  if (normalized.startsWith('01') && normalized.length === 11) {
    normalized = `${WHATSAPP_CONFIG.defaultCountryCode}${normalized.slice(1)}`;
  }
  // Missing leading zero (1XXXXXXXXX - 10 digits)
  else if (normalized.startsWith('1') && normalized.length === 10) {
    normalized = `${WHATSAPP_CONFIG.defaultCountryCode}${normalized}`;
  }

  // Check if it's an Egyptian mobile and validate against official telecom prefixes (010, 011, 012, 015)
  if (normalized.startsWith(WHATSAPP_CONFIG.defaultCountryCode)) {
    if (normalized.length === 12 && EGYPTIAN_MOBILE_REGEX.test(normalized)) {
      return normalized;
    }
    // If it starts with 20 but is not a valid 12-digit Egyptian mobile, reject
    if (normalized.length === 12 && !EGYPTIAN_MOBILE_REGEX.test(normalized)) {
      return null;
    }
  }

  return normalized;
}

/**
 * Normalizes an Egyptian mobile number to standard local format (01XXXXXXXXX).
 */
export function toEgyptianLocal(rawPhone: string | null | undefined): string {
  if (!rawPhone) return '';

  let digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('002')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('20') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  if (digits.startsWith('1') && digits.length === 10) {
    return `0${digits}`;
  }
  return digits;
}

/**
 * Validates whether a given phone represents a valid Egyptian mobile number.
 */
export function isValidEgyptianPhone(rawPhone: string | null | undefined): boolean {
  const e164 = toWhatsAppE164(rawPhone);
  return e164 !== null && EGYPTIAN_MOBILE_REGEX.test(e164);
}
