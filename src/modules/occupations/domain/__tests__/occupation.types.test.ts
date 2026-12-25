import { describe, expect, it } from 'vitest';
import { DEFAULT_OCCUPATIONS_SEED } from '@/config/occupations.seed';
import {
  createOccupationInputSchema,
  deriveBilingualLabels,
  normalizeOccupationKey,
} from '../occupation.types';

describe('Occupation domain types & seed integrity', () => {
  it('normalizes Arabic diacritics, tatweel, alef variants, ta-marbuta, ya, and casing', () => {
    expect(normalizeOccupationKey('  أخصـائي   تَغذِية  ')).toBe('اخصائي تغذيه');
    expect(normalizeOccupationKey('إدارة أعمــال')).toBe('اداره اعمال');
    expect(normalizeOccupationKey('مصطفى')).toBe('مصطفي');
    expect(normalizeOccupationKey('Software   ENGINEER')).toBe('software engineer');
  });

  it('derives bilingual fields cleanly for Arabic vs Latin-only submissions', () => {
    expect(deriveBilingualLabels('مهندس ذكاء اصطناعي')).toEqual({
      labelAr: 'مهندس ذكاء اصطناعي',
      labelEn: null,
      normalizedKey: 'مهندس ذكاء اصطناعي',
      normalizedKeyEn: null,
    });

    expect(deriveBilingualLabels('Data Scientist')).toEqual({
      labelAr: 'Data Scientist',
      labelEn: 'Data Scientist',
      normalizedKey: 'data scientist',
      normalizedKeyEn: 'data scientist',
    });
  });

  it('rejects empty, too-short, URL, and numeric/symbol-only inputs with localized messages', () => {
    const arSchema = createOccupationInputSchema('ar');
    const enSchema = createOccupationInputSchema('en');

    expect(arSchema.safeParse({ label: 'أ' }).success).toBe(false);
    expect(arSchema.safeParse({ label: '123456' }).success).toBe(false);
    expect(arSchema.safeParse({ label: '---' }).success).toBe(false);
    expect(arSchema.safeParse({ label: 'https://spam.example.com' }).success).toBe(false);
    expect(enSchema.safeParse({ label: 'www.spam.com' }).success).toBe(false);

    const parsed = arSchema.safeParse({ label: '  مهندس\u0007   ذكاء اصطناعي  ' });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.label).toBe('مهندس ذكاء اصطناعي');
    }
  });

  it('seeds exactly 40 distinct bilingual jobs with unique normalized Arabic and English keys', () => {
    expect(DEFAULT_OCCUPATIONS_SEED).toHaveLength(40);

    const arKeys = new Set<string>();
    const enKeys = new Set<string>();

    for (const seed of DEFAULT_OCCUPATIONS_SEED) {
      const arKey = normalizeOccupationKey(seed.labelAr);
      const enKey = normalizeOccupationKey(seed.labelEn);
      expect(arKey.length).toBeGreaterThanOrEqual(2);
      expect(enKey.length).toBeGreaterThanOrEqual(2);
      expect(arKeys.has(arKey)).toBe(false);
      expect(enKeys.has(enKey)).toBe(false);
      arKeys.add(arKey);
      enKeys.add(enKey);
    }
  });
});
