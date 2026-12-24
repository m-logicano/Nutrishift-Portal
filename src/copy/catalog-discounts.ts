import { catalogDiscountsAr } from './catalog-discounts.ar';
import { catalogDiscountsEn } from './catalog-discounts.en';

export type CatalogDiscountsLocale = 'ar' | 'en';

export function getCatalogDiscountsCopy(locale?: string | null) {
  const normalized = (locale || 'ar').toLowerCase().startsWith('en') ? 'en' : 'ar';
  return normalized === 'en' ? catalogDiscountsEn : catalogDiscountsAr;
}

export { catalogDiscountsAr, catalogDiscountsEn };
