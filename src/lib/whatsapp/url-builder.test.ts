import { describe, it, expect } from 'vitest';
import { buildWhatsAppUrl } from './url-builder';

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
