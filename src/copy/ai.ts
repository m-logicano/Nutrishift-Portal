import type { AdminUiLocale } from '@/config/locale';
import { AI_COPY_AR, type AICopyDictionary } from './ai.ar';
import { AI_COPY_EN } from './ai.en';

export type AiCopyLocale = AdminUiLocale;
export type { AICopyDictionary };
export { AI_COPY_AR, AI_COPY_EN };

export function getAiCopy(locale?: AdminUiLocale): AICopyDictionary {
  return locale === 'en' ? AI_COPY_EN : AI_COPY_AR;
}
