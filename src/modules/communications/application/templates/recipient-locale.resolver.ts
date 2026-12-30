import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import type { TemplateLocale } from '../../domain/templates/message-template.types';

export interface ResolveRecipientLocaleInput {
  readonly explicitLocale?: string | null;
  readonly patientLocale?: string | null;
  readonly fallbackLocale?: TemplateLocale;
}

function normalizeLocale(value: string | null | undefined): TemplateLocale | null {
  if (!value) return null;
  const lower = value.trim().toLowerCase();
  if (lower.startsWith('en')) return 'en';
  if (lower.startsWith('ar')) return 'ar';
  return null;
}

/**
 * Deterministic recipient locale resolver used across HTTP requests, BullMQ workers,
 * Stripe webhooks, and automated workflows.
 * Precedence: explicit request locale -> patient preference -> clinic default ('ar').
 */
export function resolveRecipientLocale(input: ResolveRecipientLocaleInput): TemplateLocale {
  return (
    normalizeLocale(input.explicitLocale) ??
    normalizeLocale(input.patientLocale) ??
    input.fallbackLocale ??
    MESSAGE_TEMPLATES_CONFIG.defaultLocale
  );
}
