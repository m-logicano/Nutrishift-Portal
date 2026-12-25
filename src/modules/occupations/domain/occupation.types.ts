import { z } from 'zod';
import { OCCUPATION_CONFIG } from '@/config/occupations';
import { getFormFieldsCopy } from '@/copy/forms';

export const OccupationItemSchema = z.object({
  id: z.string().min(1),
  labelAr: z.string().min(1),
  labelEn: z.string().nullable(),
  category: z.string().nullable(),
  sortOrder: z.number().int(),
  isSystemDefault: z.boolean(),
});

export type OccupationItem = z.infer<typeof OccupationItemSchema>;

export interface CreateOccupationRepoInput {
  readonly tenantId: string;
  readonly labelAr: string;
  readonly labelEn: string | null;
  readonly normalizedKey: string;
  readonly normalizedKeyEn: string | null;
  readonly category: string | null;
  readonly createdBy: string | null;
}

export type OccupationActionErrorCode =
  | 'UNAUTHORIZED'
  | 'VALIDATION'
  | 'LIMIT_REACHED'
  | 'UNEXPECTED';

export type OccupationActionResult =
  | {
      readonly success: true;
      readonly item: OccupationItem;
      readonly created: boolean;
    }
  | {
      readonly success: false;
      readonly code: OccupationActionErrorCode;
      readonly error: string;
      readonly fieldErrors?: Record<string, string>;
    };

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670]/g;
const ARABIC_TATWEEL_REGEX = /\u0640/g;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/g;

/**
 * Strips ASCII control characters and collapses repeated whitespace.
 */
export function sanitizeOccupationLabel(raw: string): string {
  return raw.replace(CONTROL_CHARS_REGEX, '').trim().replace(/\s+/g, ' ');
}

/**
 * Produces a canonical comparison key for Arabic and Latin occupation labels.
 * Strips diacritics and tatweel, unifies alef/ta-marbuta/alef-maqsura, and lowercases.
 */
export function normalizeOccupationKey(text: string): string {
  return sanitizeOccupationLabel(text)
    .toLowerCase()
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(ARABIC_TATWEEL_REGEX, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

/**
 * Splits a single free-text occupation submission into Arabic/English columns.
 * Latin-only entries populate both labelAr (NOT NULL canonical store) and labelEn.
 */
export function deriveBilingualLabels(cleanedLabel: string): {
  readonly labelAr: string;
  readonly labelEn: string | null;
  readonly normalizedKey: string;
  readonly normalizedKeyEn: string | null;
} {
  const hasArabic = OCCUPATION_CONFIG.validation.arabicScriptPattern.test(cleanedLabel);
  const hasLatin = OCCUPATION_CONFIG.validation.latinScriptPattern.test(cleanedLabel);
  const normalized = normalizeOccupationKey(cleanedLabel);

  if (!hasArabic && hasLatin) {
    return {
      labelAr: cleanedLabel,
      labelEn: cleanedLabel,
      normalizedKey: normalized,
      normalizedKeyEn: normalized,
    };
  }

  return {
    labelAr: cleanedLabel,
    labelEn: null,
    normalizedKey: normalized,
    normalizedKeyEn: null,
  };
}

/**
 * Builds the localized Zod schema for creating a new occupation catalog entry.
 */
export function createOccupationInputSchema(locale: 'ar' | 'en' = 'ar') {
  const copy = getFormFieldsCopy(locale).occupation.validation;
  const { minLabelLength, maxLabelLength, maxCategoryLength, meaningfulLetterPattern, forbiddenUrlPattern } =
    OCCUPATION_CONFIG.validation;

  return z.object({
    label: z
      .string()
      .transform(sanitizeOccupationLabel)
      .pipe(
        z
          .string()
          .min(minLabelLength, copy.tooShort)
          .max(maxLabelLength, copy.tooLong)
          .refine((val) => meaningfulLetterPattern.test(val), copy.invalidFormat)
          .refine((val) => !forbiddenUrlPattern.test(val), copy.invalidFormat)
      ),
    category: z
      .string()
      .transform(sanitizeOccupationLabel)
      .pipe(z.string().max(maxCategoryLength))
      .optional(),
  });
}

export type CreateOccupationInput = z.input<ReturnType<typeof createOccupationInputSchema>>;
