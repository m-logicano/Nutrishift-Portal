/**
 * Centralized WhatsApp URL Builder
 * Single source of truth adhering to Principle II (No Hardcoded Values)
 */

import { WHATSAPP_CONFIG } from '@/config/communications';
import { toWhatsAppE164 } from '@/lib/phone/phone-utils';

/**
 * Builds a valid, URL-encoded wa.me link.
 *
 * @param phone - Raw phone number (will be normalized to E.164 without leading '+')
 * @param message - Optional message text (will be encoded with encodeURIComponent)
 * @returns Fully formatted wa.me URL or null if both phone and message are missing/invalid
 */
export function buildWhatsAppUrl(
  phone: string | null | undefined,
  message?: string | null
): string | null {
  const normalizedPhone = toWhatsAppE164(phone);
  const trimmedMessage = message?.trim();

  if (normalizedPhone) {
    const base = `${WHATSAPP_CONFIG.waBaseUrl}/${normalizedPhone}`;
    return trimmedMessage ? `${base}?text=${encodeURIComponent(trimmedMessage)}` : base;
  }

  // Handle generic message share links without a pre-set recipient phone (e.g. share cards)
  if (trimmedMessage) {
    return `${WHATSAPP_CONFIG.waBaseUrl}/?text=${encodeURIComponent(trimmedMessage)}`;
  }

  return null;
}
