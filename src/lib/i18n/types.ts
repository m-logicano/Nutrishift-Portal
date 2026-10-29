export type SupportedLocale = 'sa' | 'eg' | 'ae' | 'ar' | 'en';

export interface LocaleConfig {
  code: SupportedLocale;
  name: string;
  flag: string;
  dir: 'rtl' | 'ltr';
  currency: 'SAR' | 'EGP' | 'AED' | 'USD';
  currencySymbol: string;
  countryName: string;
  whatsappNumber: string;
  defaultWaMessage: string;
}

export const LOCALES_CONFIG: Record<SupportedLocale, LocaleConfig> = {
  sa: {
    code: 'sa',
    name: 'السعودية',
    flag: '🇸🇦',
    dir: 'rtl',
    currency: 'SAR',
    currencySymbol: 'ر.س',
    countryName: 'المملكة العربية السعودية',
    whatsappNumber: '966500000000',
    defaultWaMessage: 'مرحباً، أنا مشترك في بوابة نيوتري شيفت (السعودية) وأحتاج استشارة مع الفريق الطبي بخصوص خطتي.',
  },
  eg: {
    code: 'eg',
    name: 'مصر',
    flag: '🇪🇬',
    dir: 'rtl',
    currency: 'EGP',
    currencySymbol: 'ج.م',
    countryName: 'جمهورية مصر العربية',
    whatsappNumber: '201000000000',
    defaultWaMessage: 'مرحباً، أنا مشترك في بوابة نيوتري شيفت (مصر) وأحتاج استشارة مع الفريق الطبي بخصوص خطتي.',
  },
  ae: {
    code: 'ae',
    name: 'الإمارات',
    flag: '🇦🇪',
    dir: 'rtl',
    currency: 'AED',
    currencySymbol: 'د.إ',
    countryName: 'الإمارات العربية المتحدة',
    whatsappNumber: '971500000000',
    defaultWaMessage: 'مرحباً، أنا مشترك في بوابة نيوتري شيفت (الإمارات) وأحتاج استشارة مع الفريق الطبي بخصوص خطتي.',
  },
  ar: {
    code: 'ar',
    name: 'العربية (دول أخرى)',
    flag: '🌐',
    dir: 'rtl',
    currency: 'USD',
    currencySymbol: '$',
    countryName: 'العربية (دول أخرى)',
    whatsappNumber: '966500000000',
    defaultWaMessage: 'مرحباً دكتور، أنا مشترك في بوابة نيوتري شيفت وأحتاج استشارة بخصوص خطتي.',
  },
  en: {
    code: 'en',
    name: 'English',
    flag: '🇬🇧',
    dir: 'ltr',
    currency: 'USD',
    currencySymbol: '$',
    countryName: 'International (English)',
    whatsappNumber: '966500000000',
    defaultWaMessage: 'Hello doctor, I am a member of NutriShift Portal and need a consultation regarding my plan.',
  },
};
