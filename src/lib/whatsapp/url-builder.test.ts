import { describe, it, expect } from 'vitest';
import { buildWhatsAppUrl, resolveBranchWhatsapp, resolveClinicWhatsapp } from './url-builder';
import { WHATSAPP_CONFIG } from '@/config/communications';

describe('buildWhatsAppUrl', () => {
  it('builds standard wa.me links with Egyptian phone numbers', () => {
    expect(buildWhatsAppUrl('01012345678')).toBe('https://wa.me/201012345678');
    expect(buildWhatsAppUrl('+201012345678')).toBe('https://wa.me/201012345678');
    expect(buildWhatsAppUrl('00201012345678')).toBe('https://wa.me/201012345678');
  });

  it('encodes message parameter properly with Arabic text and special characters', () => {
    const message = 'مرحباً أحمد، هذا رابط استمارة التقييم الخاصة بك: https://example.com/test?a=1&b=2';
    const expected = `https://wa.me/201012345678?text=${encodeURIComponent(message)}`;
    expect(buildWhatsAppUrl('01012345678', message)).toBe(expected);
  });

  it('builds generic share link when phone is omitted but message is provided', () => {
    const message = 'حجز موعد عبر نوتري شفت: https://portal.example.com';
    const expected = `https://wa.me/?text=${encodeURIComponent(message)}`;
    expect(buildWhatsAppUrl(null, message)).toBe(expected);
    expect(buildWhatsAppUrl(undefined, message)).toBe(expected);
    expect(buildWhatsAppUrl('', message)).toBe(expected);
  });

  it('returns null when both phone and message are empty or invalid', () => {
    expect(buildWhatsAppUrl(null)).toBeNull();
    expect(buildWhatsAppUrl(undefined)).toBeNull();
    expect(buildWhatsAppUrl('')).toBeNull();
    expect(buildWhatsAppUrl('invalid_phone', '')).toBeNull();
  });
});

describe('resolveClinicWhatsapp', () => {
  it('returns configured number when valid and not placeholder', () => {
    expect(resolveClinicWhatsapp('+20 106 208 8820')).toBe('+20 106 208 8820');
    expect(resolveClinicWhatsapp('01098765432')).toBe('01098765432');
  });

  it('falls back to defaultClinicWhatsapp when null, empty, or placeholder', () => {
    expect(resolveClinicWhatsapp(null)).toBe(WHATSAPP_CONFIG.defaultClinicWhatsapp);
    expect(resolveClinicWhatsapp(undefined)).toBe(WHATSAPP_CONFIG.defaultClinicWhatsapp);
    expect(resolveClinicWhatsapp('')).toBe(WHATSAPP_CONFIG.defaultClinicWhatsapp);
    expect(resolveClinicWhatsapp('+20 100 000 0000')).toBe(WHATSAPP_CONFIG.defaultClinicWhatsapp);
  });
});

describe('resolveBranchWhatsapp', () => {
  it('prefers branch-specific whatsapp when valid and non-empty', () => {
    expect(resolveBranchWhatsapp({ whatsapp: '+201019915051' }, '+201024146412')).toBe('+201019915051');
  });

  it('falls back to clinic whatsapp when branch whatsapp is omitted, empty, or placeholder', () => {
    expect(resolveBranchWhatsapp({ whatsapp: '' }, '+201024146412')).toBe('+201024146412');
    expect(resolveBranchWhatsapp(undefined, '+201024146412')).toBe('+201024146412');
    expect(resolveBranchWhatsapp({ whatsapp: '+20 100 000 0000' }, '+201024146412')).toBe('+201024146412');
  });

  it('falls back to defaultClinicWhatsapp when both branch and clinic whatsapp are missing', () => {
    expect(resolveBranchWhatsapp({ whatsapp: '' }, '')).toBe(WHATSAPP_CONFIG.defaultClinicWhatsapp);
  });
});
