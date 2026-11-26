import type { AdminUiLocale } from '@/config/locale';
import { FOOD_RECALL_COPY_AR, type FoodRecallCopy } from './food-recall.ar';
import { FOOD_RECALL_COPY_EN } from './food-recall.en';

export * from './food-recall.ar';
export * from './food-recall.en';

export function getFoodRecallCopy(locale: AdminUiLocale = 'ar'): FoodRecallCopy {
  return locale === 'en' ? FOOD_RECALL_COPY_EN : FOOD_RECALL_COPY_AR;
}
