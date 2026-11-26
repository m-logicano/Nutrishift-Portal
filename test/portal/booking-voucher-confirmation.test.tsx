import { describe, it, expect } from 'vitest';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { PortalBookingView } from '@/views/portal/PortalBookingView';
import { AdvancePaymentModal } from '@/components/portal/AdvancePaymentModal';

describe('Public Booking Voucher Confirmation & Advance Payment Copy Tests', () => {
  it('exports valid PortalBookingView and AdvancePaymentModal components', () => {
    expect(typeof PortalBookingView).toBe('function');
    expect(typeof AdvancePaymentModal).toBe('function');
  });

  describe('Arabic (ar) publicBooking copy dictionary', () => {
    const copyAr = APPOINTMENTS_COPY.ar.publicBooking;

    it('corrects confirmation semantics to Pending Clinic Confirmation', () => {
      expect(copyAr.statusNotice).toBe(
        'حالة الحجز الحالية: بانتظار تأكيد العيادة (Pending Clinic Confirmation)'
      );
      expect(copyAr.statusNoticeDesc).toContain('سيقوم فريق الاستقبال بمراجعة وتأكيد موعدك');
      expect(copyAr.statusNoticeDesc).not.toContain('لا يتطلب الدفع الآن');
    });

    it('provides clear advance payment proof of certainty options', () => {
      expect(copyAr.advancePaymentTitle).toBe('تأكيد الحجز الفوري بالدفع المسبق (إثبات الجدية)');
      expect(copyAr.advancePaymentDesc).toContain('إنستاباي أو المحفظة الذكية');
      expect(copyAr.advancePaymentBtn).toContain('سداد الرسوم وتأكيد الحجز الآن');
      expect(copyAr.paymentUnderReviewBadge).toBe('قيد تدقيق التحويل ⏳');
      expect(copyAr.paymentUnderReviewDesc).toContain('تم استلام بيانات التحويل');
    });

    it('has complete advancePaymentModal sub-dictionary', () => {
      const modalCopy = copyAr.advancePaymentModal;
      expect(modalCopy.title).toBe('سداد رسوم الكشف وتأكيد الحجز الفوري');
      expect(modalCopy.feeDue).toBe('المبلغ المطلوب سداده:');
      expect(modalCopy.selectChannel).toBe('اختر وسيلة التحويل:');
      expect(modalCopy.accountHolder).toBe('اسم المستلم:');
      expect(modalCopy.accountNumber).toBe('رقم الحساب / المحفظة / المعرف:');
      expect(modalCopy.copyBtn).toBe('نسخ');
      expect(modalCopy.copySuccess).toBe('تم النسخ بنجاح!');
      expect(modalCopy.transactionRefLabel).toContain('رقم العملية');
      expect(modalCopy.submitBtn).toBe('تأكيد السداد وإرسال الإثبات');
    });

    it('replaces inverted self-confirmation button with clinic inquiry and receipt dispatch', () => {
      expect(copyAr.whatsappInquireBtn).toBe('تواصل مع العيادة للاستفسار عبر واتساب');
      expect(copyAr.whatsappReceiptBtn).toContain('إرسال صورة الإيصال عبر واتساب');
    });
  });

  describe('English (en) publicBooking copy dictionary', () => {
    const copyEn = APPOINTMENTS_COPY.en.publicBooking;

    it('corrects confirmation semantics in English', () => {
      expect(copyEn.statusNotice).toBe('Current status: Pending Clinic Confirmation');
      expect(copyEn.statusNoticeDesc).toContain('Our reception team will review and confirm');
    });

    it('provides advance payment proof of certainty options in English', () => {
      expect(copyEn.advancePaymentTitle).toBe('Fast-Track Immediate Booking via Advance Payment');
      expect(copyEn.advancePaymentBtn).toContain('Pay Fee & Confirm Booking Now');
      expect(copyEn.paymentUnderReviewBadge).toBe('Payment Under Review ⏳');
    });

    it('has complete advancePaymentModal sub-dictionary in English', () => {
      const modalCopy = copyEn.advancePaymentModal;
      expect(modalCopy.title).toBe('Pay Consultation Fee & Confirm Booking');
      expect(modalCopy.submitBtn).toBe('Submit Proof & Confirm');
      expect(modalCopy.copyBtn).toBe('Copy');
    });
  });
});
