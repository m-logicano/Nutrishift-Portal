import type { AdminUiLocale } from '@/config/locale';
import { SYMPTOMS_COPY_AR } from './symptoms.ar';
import { SYMPTOMS_COPY_EN, type SymptomsCopy } from './symptoms.en';

export function getSymptomsCopy(locale: AdminUiLocale = 'ar'): SymptomsCopy {
  return locale === 'en' ? SYMPTOMS_COPY_EN : (SYMPTOMS_COPY_AR as unknown as SymptomsCopy);
}

export { SYMPTOMS_COPY_AR, SYMPTOMS_COPY_EN };
export type { SymptomsCopy };
