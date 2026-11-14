import { describe, it, expect } from 'vitest';
import {
  normalizeArabicText,
  areFirstNamesMatching,
} from '../arabic-name-normalizer';

describe('arabic-name-normalizer', () => {
  it('normalizes Alef variations into bare Alef', () => {
    expect(normalizeArabicText('أحمد')).toBe('احمد');
    expect(normalizeArabicText('إبراهيم')).toBe('ابراهيم');
    expect(normalizeArabicText('آية')).toBe('ايه');
  });

  it('normalizes Taa Marbuta into Haa', () => {
    expect(normalizeArabicText('فاطمة')).toBe('فاطمه');
    expect(normalizeArabicText('سارة')).toBe('ساره');
  });

  it('normalizes Alef Maqsura into Yaa', () => {
    expect(normalizeArabicText('منى')).toBe('مني');
    expect(normalizeArabicText('هدى')).toBe('هدي');
    expect(normalizeArabicText('مصطفى')).toBe('مصطفي');
  });

  it('strips tashkeel diacritics and tatweel', () => {
    expect(normalizeArabicText('مُحَمَّد')).toBe('محمد');
    expect(normalizeArabicText('أحـــمد')).toBe('احمد');
  });

  it('correctly matches names despite orthographic variations', () => {
    expect(areFirstNamesMatching('أحمد محمد', 'احمد علي')).toBe(true);
    expect(areFirstNamesMatching('سارة إبراهيم', 'ساره خليل')).toBe(true);
    expect(areFirstNamesMatching('منى السيد', 'مني كمال')).toBe(true);
    expect(areFirstNamesMatching('محمود مصطفى', 'احمد مصطفى')).toBe(false);
  });
});
