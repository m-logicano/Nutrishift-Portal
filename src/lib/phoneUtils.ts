import { convertArabicIndicNumerals } from '@/modules/patients/domain/phone-normalizer';

export interface CountryPhoneConfig {
  dialCode: string;
  mask: string;
  digits: number;
  name: string;
}

export const COUNTRY_PHONE_CONFIGS: Record<string, CountryPhoneConfig> = {
  // Arab / Middle East countries
  eg: { dialCode: '20', mask: '.. .... ....', digits: 10, name: 'Egypt' },
  sa: { dialCode: '966', mask: '.. ... ....', digits: 9, name: 'Saudi Arabia' },
  ae: { dialCode: '971', mask: '.. ... ....', digits: 9, name: 'United Arab Emirates' },
  kw: { dialCode: '965', mask: '.... ....', digits: 8, name: 'Kuwait' },
  qa: { dialCode: '974', mask: '.... ....', digits: 8, name: 'Qatar' },
  bh: { dialCode: '973', mask: '.... ....', digits: 8, name: 'Bahrain' },
  om: { dialCode: '968', mask: '.... ....', digits: 8, name: 'Oman' },
  jo: { dialCode: '962', mask: '. .... ....', digits: 9, name: 'Jordan' },
  iq: { dialCode: '964', mask: '... ... ....', digits: 10, name: 'Iraq' },
  lb: { dialCode: '961', mask: '.. ... ...', digits: 8, name: 'Lebanon' },
  ps: { dialCode: '970', mask: '.. ... ....', digits: 9, name: 'Palestine' },
  ma: { dialCode: '212', mask: '... ... ...', digits: 9, name: 'Morocco' },
  dz: { dialCode: '213', mask: '... .. .. ..', digits: 9, name: 'Algeria' },
  tn: { dialCode: '216', mask: '.. ... ...', digits: 8, name: 'Tunisia' },
  ly: { dialCode: '218', mask: '.. ... ....', digits: 9, name: 'Libya' },
  sd: { dialCode: '249', mask: '.. ... ....', digits: 9, name: 'Sudan' },
  ye: { dialCode: '967', mask: '... ... ...', digits: 9, name: 'Yemen' },
  sy: { dialCode: '963', mask: '... ... ...', digits: 9, name: 'Syria' },

  // Other major countries
  tr: { dialCode: '90', mask: '... ... .. ..', digits: 10, name: 'Turkey' },
  us: { dialCode: '1', mask: '(...) ...-....', digits: 10, name: 'United States' },
  ca: { dialCode: '1', mask: '(...) ...-....', digits: 10, name: 'Canada' },
  gb: { dialCode: '44', mask: '.... ......', digits: 10, name: 'United Kingdom' },
  de: { dialCode: '49', mask: '... ........', digits: 10, name: 'Germany' },
  fr: { dialCode: '33', mask: '. .. .. .. ..', digits: 9, name: 'France' },
  it: { dialCode: '39', mask: '... ... ....', digits: 10, name: 'Italy' },
  es: { dialCode: '34', mask: '... ... ...', digits: 9, name: 'Spain' },
};

/**
 * Pre-formatted masks object for react-phone-input-2
 */
export const PHONE_MASKS = Object.fromEntries(
  Object.entries(COUNTRY_PHONE_CONFIGS).map(([iso, conf]) => [iso, conf.mask])
);

/**
 * Cleans phone number input:
 * 1. Keeps only digits.
 * 2. Automatically strips unnecessary leading '0' after dialCode (e.g. Egypt 20 010... -> 20 10...).
 * 3. Enforces strict maximum length of national digits based on real count.
 */
export function cleanPhoneNumber(
  rawPhone: string,
  dialCode?: string,
  countryCode?: string
): string {
  const converted = convertArabicIndicNumerals(rawPhone || '');
  let val = converted.replace(/\D/g, '');
  if (!val) return '';

  const iso = countryCode?.toLowerCase() || '';
  const config = COUNTRY_PHONE_CONFIGS[iso];
  const activeDial = dialCode || (config ? config.dialCode : '');

  // Strip redundant leading zero after dialCode if present
  if (activeDial && val.startsWith(activeDial + '0')) {
    val = activeDial + val.slice(activeDial.length + 1);
  }

  // Strict maximum digit length enforcement
  if (config && activeDial && val.startsWith(activeDial)) {
    const nationalDigits = val.slice(activeDial.length);
    if (nationalDigits.length > config.digits) {
      val = activeDial + nationalDigits.slice(0, config.digits);
    }
  } else if (activeDial && val.startsWith(activeDial)) {
    if (val.length > 15) {
      val = val.slice(0, 15);
    }
  }

  return val;
}

/**
 * Identifies Egyptian carrier from national phone number
 */
export function getEgyptianCarrier(phone: string): string | null {
  const digits = (phone || '').replace(/\D/g, '');
  let national = digits;

  // If starts with 20, remove country code
  if (digits.startsWith('20')) {
    national = digits.slice(2);
  }

  // Handle leading zero (both full 10-digit national input and partial +20 country-coded input)
  if (
    !national.startsWith('0') &&
    (national.length === 10 || (digits.startsWith('20') && national.startsWith('1')))
  ) {
    national = '0' + national;
  }

  if (national.startsWith('010')) return 'فودافون (Vodafone)';
  if (national.startsWith('011')) return 'اتصالات (e&)';
  if (national.startsWith('012')) return 'أورنج (Orange)';
  if (national.startsWith('015')) return 'وي (WE)';
  return null;
}

/**
 * Validates whether the phone number has the real required number of digits.
 */
export function validatePhoneNumber(
  phone: string,
  dialCode?: string,
  countryCode?: string
): { isValid: boolean; carrier?: string | null; formatted: string; error?: string } {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) {
    return { isValid: false, formatted: '', error: 'رقم الهاتف مطلوب.' };
  }

  const iso = countryCode?.toLowerCase() || 'eg';
  const config = COUNTRY_PHONE_CONFIGS[iso];
  const activeDial = dialCode || (config ? config.dialCode : '20');

  // If Egypt
  if (iso === 'eg' || activeDial === '20') {
    let national = digits.startsWith('20') ? digits.slice(2) : digits;
    if (!national.startsWith('0') && national.length === 10) {
      national = '0' + national;
    }
    const carrier = getEgyptianCarrier(national);
    const isValid = national.length === 11 && Boolean(carrier);
    return {
      isValid,
      carrier,
      formatted: `+20${national.startsWith('0') ? national.slice(1) : national}`,
      error: isValid ? undefined : 'يرجى إدخال رقم محمول مصري صحيح (11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015).',
    };
  }

  // International
  let nationalDigits = digits;
  if (activeDial && digits.startsWith(activeDial)) {
    nationalDigits = digits.slice(activeDial.length);
  }

  if (config) {
    const isValid = nationalDigits.length === config.digits;
    return {
      isValid,
      carrier: null,
      formatted: `+${activeDial}${nationalDigits}`,
      error: isValid ? undefined : `رقم الهاتف غير مكتمل (المتوقع ${config.digits} أرقام بعد الكود).`,
    };
  }

  // Fallback E.164 rule (at least 8 digits, max 15)
  const isValid = digits.length >= 8 && digits.length <= 15;
  return {
    isValid,
    carrier: null,
    formatted: `+${digits}`,
    error: isValid ? undefined : 'يرجى إدخال رقم هاتف دولي صالح.',
  };
}
