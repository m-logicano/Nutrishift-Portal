import { resourcesAr } from './resources.ar';
import { resourcesEn } from './resources.en';

export type ResourcesLocale = 'ar' | 'en';
export type ResourcesCopy = typeof resourcesEn;

export function getResourcesCopy(locale: ResourcesLocale | string = 'ar'): ResourcesCopy {
  const normalized = locale === 'en' ? 'en' : 'ar';
  return (normalized === 'en' ? resourcesEn : resourcesAr) as unknown as ResourcesCopy;
}

export { resourcesAr, resourcesEn };
