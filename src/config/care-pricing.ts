/**
 * Centralized Configuration for Care Packages & Multi-Duration Pricing Matrix
 * Single Source of Truth (SSOT) configuration for Nutrishift Clinical Portal
 * Adheres strictly to Constitution Principle II (No Hardcoded Values)
 */

export const CARE_PACKAGE_ITEM_CODES = {
  BASIC: 'prod_VGuLgXBRxzwktA',
  COMPREHENSIVE: 'prod_VGuLgsySQx2YWO',
  INTENSIVE: 'prod_VGuLKzWMT9TVVE',
  VIP: 'prod_VGuLP2wWqCwfU4',
} as const;

export const ORDERED_CARE_PACKAGE_ITEM_CODES = [
  CARE_PACKAGE_ITEM_CODES.BASIC,
  CARE_PACKAGE_ITEM_CODES.COMPREHENSIVE,
  CARE_PACKAGE_ITEM_CODES.INTENSIVE,
  CARE_PACKAGE_ITEM_CODES.VIP,
] as const;

export const CARE_PACKAGE_DURATIONS = [1, 3, 6, 12] as const;
export type CarePackageDuration = (typeof CARE_PACKAGE_DURATIONS)[number];

export const SUPPORTED_CARE_CURRENCIES = ['EGP', 'SAR', 'AED', 'USD'] as const;
export type SupportedCareCurrency = (typeof SUPPORTED_CARE_CURRENCIES)[number];

export const CARE_CURRENCY_SYMBOLS: Record<SupportedCareCurrency, { ar: string; en: string }> = {
  EGP: { ar: 'ج.م', en: 'EGP' },
  SAR: { ar: 'ر.س', en: 'SAR' },
  AED: { ar: 'د.إ', en: 'AED' },
  USD: { ar: '$', en: '$' },
};

export const CARE_CACHE_CONFIG = {
  revalidateSeconds: 300, // 5 minutes
  tags: ['doctype-item', 'doctype-item-price', 'care-packages'] as const,
};

export const CARE_WHATSAPP_CONFIG = {
  defaultPhone: process.env.NEXT_PUBLIC_WHATSAPP_PHONE || '201069677332',
};

export const CARE_MANUAL_PAYMENT_CONFIG = {
  instapayUsername: process.env.NEXT_PUBLIC_INSTAPAY_USERNAME || 'nutrishift@instapay',
  vodafoneCashNumber: process.env.NEXT_PUBLIC_VODAFONE_CASH_NUMBER || '01000000000',
  whatsappPhone: process.env.NEXT_PUBLIC_WHATSAPP_PHONE || '201069677332',
};

/**
 * Format currency amount with currency symbol
 */
export function formatCareCurrency(
  amount: number,
  currency: SupportedCareCurrency,
  lang: 'ar' | 'en' = 'ar'
): string {
  const formattedNumber = Math.round(amount).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');
  const symbol = CARE_CURRENCY_SYMBOLS[currency][lang];

  if (currency === 'USD') {
    return `$${Math.round(amount).toLocaleString('en-US')}`;
  }

  return lang === 'ar' ? `${formattedNumber} ${symbol}` : `${symbol} ${formattedNumber}`;
}

/**
 * Generates pre-filled WhatsApp link for direct package subscription & booking
 */
export function generateCareWhatsAppUrl(options: {
  packageTitle: string;
  durationMonths: number;
  currency: SupportedCareCurrency;
  priceFormatted: string;
  lang?: 'ar' | 'en';
  phone?: string;
}): string {
  const { packageTitle, durationMonths, priceFormatted, lang = 'ar', phone = CARE_WHATSAPP_CONFIG.defaultPhone } = options;
  const cleanPhone = phone.replace(/[^\d]/g, '');

  let durationLabel = '';
  if (lang === 'ar') {
    durationLabel =
      durationMonths === 1
        ? 'شهر واحد'
        : durationMonths === 3
        ? '3 شهور'
        : durationMonths === 6
        ? '6 شهور'
        : '12 شهر';
  } else {
    durationLabel = `${durationMonths} Month${durationMonths > 1 ? 's' : ''}`;
  }

  const message =
    lang === 'ar'
      ? `مرحباً د. أحمد، أود الاشتراك في ${packageTitle} - مدة (${durationLabel}) بقيمة ${priceFormatted}. أرجو تزويدي بخطوات بدء المتابعة وتأكيد الاشتراك.`
      : `Hello Dr. Ahmed, I would like to subscribe to ${packageTitle} - Duration (${durationLabel}) for ${priceFormatted}. Please guide me through the onboarding and confirmation steps.`;

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
