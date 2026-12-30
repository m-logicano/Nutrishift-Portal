import { MESSAGE_TEMPLATES_COPY_AR } from './message-templates.ar';
import { MESSAGE_TEMPLATES_COPY_EN } from './message-templates.en';

export type MessageTemplatesCopy =
  | typeof MESSAGE_TEMPLATES_COPY_AR
  | typeof MESSAGE_TEMPLATES_COPY_EN;

export function getMessageTemplatesCopy(locale: 'ar' | 'en' = 'ar'): MessageTemplatesCopy {
  return locale === 'en' ? MESSAGE_TEMPLATES_COPY_EN : MESSAGE_TEMPLATES_COPY_AR;
}
