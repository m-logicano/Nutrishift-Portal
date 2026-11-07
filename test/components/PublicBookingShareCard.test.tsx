import { describe, it, expect } from 'vitest';
import { PublicBookingShareCard } from '@/components/admin/PublicBookingShareCard';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';

describe('PublicBookingShareCard Component & Copy Tests', () => {
  it('exports a valid PublicBookingShareCard React component', () => {
    expect(typeof PublicBookingShareCard).toBe('function');
    expect(PublicBookingShareCard.name).toBe('PublicBookingShareCard');
  });

  it('contains the publicBooking route in APPOINTMENTS_CONFIG', () => {
    expect(APPOINTMENTS_CONFIG.routes).toBeDefined();
    expect(APPOINTMENTS_CONFIG.routes.publicBooking).toBe('/book');
  });

  it('has complete publicBookingShare copy dictionary in Arabic', () => {
    const copyAr = APPOINTMENTS_COPY.ar.publicBookingShare;
    expect(copyAr.badge).toBe('خدمة الحجز الذاتي للمرضى');
    expect(copyAr.triggerBtn).toBe('طريقة الحجز الذاتي للمرضى من هنا');
    expect(copyAr.title).toBe('رابط حجز المواعيد العام');
    expect(copyAr.note).toContain('أرسل هذا الرابط للعملاء والمرضى');
    expect(copyAr.copyLinkBtn).toBe('نسخ الرابط');
    expect(copyAr.copiedFeedback).toBe('تم النسخ ✓');
    expect(copyAr.openPageBtn).toBe('معاينة صفحة الحجز');
    expect(copyAr.shareWhatsappBtn).toBe('إرسال عبر واتساب');
    expect(copyAr.collapseTooltip).toBe('تصغير / تكبير البطاقة');
    expect(copyAr.closeBtn).toBe('إغلاق');

    const testUrl = 'https://portal.nutri-shift.com/book';
    const waMsg = copyAr.whatsappMessage(testUrl);
    expect(waMsg).toContain(testUrl);
    expect(waMsg).toContain('احجز استشارتك الطبية أونلاين');
  });

  it('has complete publicBookingShare copy dictionary in English', () => {
    const copyEn = APPOINTMENTS_COPY.en.publicBookingShare;
    expect(copyEn.badge).toBe('Patient Self-Booking Service');
    expect(copyEn.triggerBtn).toBe('Patient Self-Booking Method Here');
    expect(copyEn.title).toBe('Public Appointment Booking Link');
    expect(copyEn.note).toContain('Send this link to patients and customers');
    expect(copyEn.copyLinkBtn).toBe('Copy Link');
    expect(copyEn.copiedFeedback).toBe('Copied ✓');
    expect(copyEn.openPageBtn).toBe('Open Booking Page');
    expect(copyEn.shareWhatsappBtn).toBe('Share via WhatsApp');
    expect(copyEn.collapseTooltip).toBe('Collapse / Expand card');
    expect(copyEn.closeBtn).toBe('Close');

    const testUrl = 'https://portal.nutri-shift.com/book';
    const waMsg = copyEn.whatsappMessage(testUrl);
    expect(waMsg).toContain(testUrl);
    expect(waMsg).toContain('Easily book your medical consultation online');
  });
});
