import type { CountryCode } from '@/config/companies/types';

/**
 * Resolves a CountryCode from phone country, address countryCode, or raw phone string
 */
export function resolveCountryCode(
  inputCountryCode?: string | null,
  phoneNumber?: string | null
): CountryCode {
  if (inputCountryCode) {
    const code = inputCountryCode.trim().toUpperCase();
    if (code === 'SA' || code === 'KSA' || code === '966') return 'SA';
    if (code === 'EG' || code === 'EGY' || code === '20') return 'EG';
    if (code === 'AE' || code === 'UAE' || code === '971') return 'AE';
    if (code === 'KW' || code === 'KWT' || code === '965') return 'KW';
    if (code === 'QA' || code === 'QAT' || code === '974') return 'QA';
  }

  if (phoneNumber) {
    const digits = phoneNumber.replace(/[^0-9]/g, '');
    if (digits.startsWith('966')) return 'SA';
    if (digits.startsWith('20') || digits.startsWith('01')) return 'EG';
    if (digits.startsWith('971')) return 'AE';
    if (digits.startsWith('965')) return 'KW';
    if (digits.startsWith('974')) return 'QA';
  }

  // Default fallback to clinic primary operational territory (Egypt)
  return 'EG';
}
