import { OCCUPATION_CONFIG } from '@/config/occupations';
import {
  normalizeOccupationKey,
  sanitizeOccupationLabel,
  type OccupationItem,
} from './occupation.types';

export type SalutationLocale = 'ar' | 'en';
export type SalutationGender = 'Male' | 'Female' | 'Other' | null | undefined;

export interface SalutationResolutionInput {
  readonly patientName?: string | null;
  readonly occupation?: string | null;
  readonly gender?: SalutationGender;
  readonly locale?: SalutationLocale;
  readonly catalog?: readonly OccupationItem[];
}

export interface ResolvedSalutation {
  readonly prefix: string | null;
  readonly cleanName: string;
  readonly displayName: string;
  readonly source: 'existing_in_name' | 'occupation_catalog' | 'default_fallback' | 'generic_no_name';
}

const KNOWN_HONORIFIC_TOKENS = new Set<string>([
  'د',
  'د.',
  'د/',
  'دكتور',
  'دكتوره',
  'دكتورة',
  'م',
  'م.',
  'م/',
  'مهندس',
  'مهندسه',
  'مهندسة',
  'باشمهندس',
  'بشمهندس',
  'أ',
  'ا',
  'أ.',
  'ا.',
  'أستاذ',
  'استاذ',
  'أستاذة',
  'استاذه',
  'كابتن',
  'شيف',
  'مستشار',
  'المستشار',
  'المستشارة',
  'المستشاره',
  'السيد',
  'السيدة',
  'السيده',
  'مدام',
  'انسة',
  'آنسة',
  'dr',
  'dr.',
  'prof',
  'prof.',
  'eng',
  'eng.',
  'mr',
  'mr.',
  'ms',
  'ms.',
  'mrs',
  'mrs.',
  'capt',
  'capt.',
  'captain',
  'coach',
  'chef',
  'counsel',
]);

function normalizeGenderBucket(gender: SalutationGender): 'male' | 'female' {
  return gender === 'Female' ? 'female' : 'male';
}

function hasExistingHonorificPrefix(cleanName: string): boolean {
  const firstToken = cleanName.split(/\s+/)[0] ?? '';
  if (!firstToken) return false;
  const normalizedToken = firstToken.toLowerCase().replace(/[.]/g, '').trim();
  return (
    KNOWN_HONORIFIC_TOKENS.has(firstToken.toLowerCase()) ||
    KNOWN_HONORIFIC_TOKENS.has(normalizedToken)
  );
}

function findMatchingOccupation(
  occupation: string,
  catalog: readonly OccupationItem[]
): OccupationItem | undefined {
  const targetKey = normalizeOccupationKey(occupation);
  if (!targetKey) return undefined;

  return catalog.find((item) => {
    const arKey = normalizeOccupationKey(item.labelAr);
    const enKey = item.labelEn ? normalizeOccupationKey(item.labelEn) : '';
    return arKey === targetKey || (enKey !== '' && enKey === targetKey);
  });
}

function pickPrefixFromOccupation(
  item: OccupationItem,
  locale: SalutationLocale,
  genderBucket: 'male' | 'female'
): string | null {
  const raw =
    locale === 'en'
      ? genderBucket === 'female'
        ? item.prefixFemaleEn ?? item.prefixMaleEn
        : item.prefixMaleEn ?? item.prefixFemaleEn
      : genderBucket === 'female'
        ? item.prefixFemaleAr ?? item.prefixMaleAr
        : item.prefixMaleAr ?? item.prefixFemaleAr;

  const trimmed = raw?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Joins a respectful prefix and name using natural Arabic/English spacing.
 * Compact dotted titles (e.g. "د. أحمد", "Dr. Ahmed") keep a single space.
 */
function combinePrefixAndName(prefix: string, cleanName: string): string {
  return `${prefix.trim()} ${cleanName.trim()}`.replace(/\s+/g, ' ').trim();
}

/**
 * Resolves the canonical respectful prefix for a patient based on occupation catalog and gender.
 * Falls back to gender-aware `أستاذ` / `أستاذة` (AR) or `Mr.` / `Ms.` (EN) when no job is provided,
 * when free-text input is unregistered, or when the registered job has no configured prefix.
 */
export function resolvePatientPrefix(input: Omit<SalutationResolutionInput, 'patientName'>): {
  readonly prefix: string;
  readonly source: 'occupation_catalog' | 'default_fallback';
} {
  const locale: SalutationLocale = input.locale === 'en' ? 'en' : 'ar';
  const genderBucket = normalizeGenderBucket(input.gender);
  const rawOccupation = input.occupation?.trim() ?? '';

  if (rawOccupation && input.catalog && input.catalog.length > 0) {
    const matched = findMatchingOccupation(rawOccupation, input.catalog);
    if (matched) {
      const catalogPrefix = pickPrefixFromOccupation(matched, locale, genderBucket);
      if (catalogPrefix) {
        return { prefix: catalogPrefix, source: 'occupation_catalog' };
      }
    }
  }

  return {
    prefix: OCCUPATION_CONFIG.defaults.prefixes[locale][genderBucket],
    source: 'default_fallback',
  };
}

/**
 * Formats a respectful patient salutation using canonical occupation prefixes.
 * Prevents double-prefixing if the patient's name already starts with an honorific.
 */
export function formatPatientSalutation(input: SalutationResolutionInput): ResolvedSalutation {
  const locale: SalutationLocale = input.locale === 'en' ? 'en' : 'ar';
  const cleanName = sanitizeOccupationLabel(input.patientName ?? '');

  if (!cleanName) {
    const generic = OCCUPATION_CONFIG.defaults.genericSalutation[locale];
    return {
      prefix: null,
      cleanName: '',
      displayName: generic,
      source: 'generic_no_name',
    };
  }

  if (hasExistingHonorificPrefix(cleanName)) {
    return {
      prefix: null,
      cleanName,
      displayName: cleanName,
      source: 'existing_in_name',
    };
  }

  const resolved = resolvePatientPrefix({
    occupation: input.occupation,
    gender: input.gender,
    locale,
    catalog: input.catalog,
  });

  return {
    prefix: resolved.prefix,
    cleanName,
    displayName: combinePrefixAndName(resolved.prefix, cleanName),
    source: resolved.source,
  };
}
