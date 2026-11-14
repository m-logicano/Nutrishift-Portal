/**
 * Multi-Country Phone Normalizer
 *
 * Normalizes phone numbers for Egypt (+20), Saudi Arabia (+966), and general E.164.
 * Handles Eastern Arabic numerals, spaces, dashes, leading double-zeroes, and local prefixes.
 */

const ARABIC_INDIC_DIGITS: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

export function convertArabicIndicNumerals(input: string): string {
  if (!input) return '';
  return input.replace(/[٠-٩]/g, (char) => ARABIC_INDIC_DIGITS[char] || char);
}

export interface DualPhoneFormats {
  e164: string;
  rawLocal: string;
  digitsOnly: string;
}

/**
 * Normalizes any phone string to canonical E.164 standard.
 */
export function normalizePhoneToE164(phone: string): string {
  if (!phone || typeof phone !== 'string') return '';

  // 1. Convert Arabic-Indic numerals to Latin numerals
  let cleaned = convertArabicIndicNumerals(phone.trim());

  // 2. Preserve leading plus if present
  const hasPlus = cleaned.startsWith('+');

  // 3. Strip all non-digit characters
  cleaned = cleaned.replace(/[^0-9]/g, '');

  if (!cleaned) return '';

  // 4. Handle leading double zeroes (00) as international prefix
  if (cleaned.startsWith('00')) {
    cleaned = cleaned.substring(2);
    return `+${cleaned}`;
  }

  // 5. If it had a leading plus and is of valid length
  if (hasPlus && cleaned.length >= 8) {
    return `+${cleaned}`;
  }

  // 6. Egyptian local numbers (01x, 10 or 11 digits, e.g. 01012866559 or 0101286655)
  if (cleaned.startsWith('01') && (cleaned.length === 11 || cleaned.length === 10)) {
    return `+2${cleaned}`;
  }

  // 7. Saudi local numbers (05x, 10 digits, e.g. 0512345678)
  if (cleaned.startsWith('05') && cleaned.length === 10) {
    return `+966${cleaned.substring(1)}`;
  }

  // 8. Egyptian numbers with country code without plus (201x, 12 digits)
  if (cleaned.startsWith('20') && cleaned.length === 12) {
    return `+${cleaned}`;
  }

  // 9. Saudi numbers with country code without plus (9665x, 12 digits)
  if (cleaned.startsWith('966') && cleaned.length === 12) {
    return `+${cleaned}`;
  }

  // 10. Fallback: prepend plus to whatever digits exist if plausible E.164 length
  return `+${cleaned}`;
}

/**
 * Extracts raw local format for local database matching.
 */
export function getRawLocalPhone(phone: string): string {
  if (!phone || typeof phone !== 'string') return '';
  const e164 = normalizePhoneToE164(phone);
  const digits = e164.replace(/[^0-9]/g, '');

  if (digits.startsWith('201') && digits.length === 12) {
    return digits.substring(2); // e.g. '01012866559' if prepended with 0
  }

  if (digits.startsWith('9665') && digits.length === 12) {
    return `0${digits.substring(3)}`; // e.g. '0512345678'
  }

  return phone.replace(/[^0-9]/g, '');
}

/**
 * Returns canonical E.164, raw local, and digits-only formats for dual querying.
 */
export function normalizePhoneDual(phone: string): DualPhoneFormats {
  const e164 = normalizePhoneToE164(phone);
  const digitsOnly = e164.replace(/[^0-9]/g, '');
  let rawLocal = digitsOnly;

  if (digitsOnly.startsWith('201') && digitsOnly.length === 12) {
    rawLocal = `0${digitsOnly.substring(2)}`; // '01012866559'
  } else if (digitsOnly.startsWith('9665') && digitsOnly.length === 12) {
    rawLocal = `0${digitsOnly.substring(3)}`; // '0512345678'
  }

  return {
    e164,
    rawLocal,
    digitsOnly,
  };
}
