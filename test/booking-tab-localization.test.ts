import { describe, it, expect } from 'vitest';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { DICTIONARIES } from '@/lib/i18n/dictionaries';
import { isArabicLocale } from '@/lib/formatters/time';

describe('Feature 045: Appointments Booking Tab Localization', () => {
  describe('Locale & Language Detection', () => {
    it('correctly identifies all Arabic dialect locales', () => {
      expect(isArabicLocale('ar')).toBe(true);
      expect(isArabicLocale('eg')).toBe(true);
      expect(isArabicLocale('sa')).toBe(true);
      expect(isArabicLocale('ae')).toBe(true);
      expect(isArabicLocale(undefined)).toBe(true);
    });

    it('correctly identifies non-Arabic locales as English/foreign', () => {
      expect(isArabicLocale('en')).toBe(false);
      expect(isArabicLocale('fr')).toBe(false);
    });
  });

  describe('Portal Reception Dictionaries Extension (T002)', () => {
    it('defines tabCalendar, quickAppointmentBtn, and noPatientsYet for Egypt (eg)', () => {
      expect(DICTIONARIES.eg.reception?.tabCalendar).toBe('التقويم وسعة الأطباء');
      expect(DICTIONARIES.eg.reception?.quickAppointmentBtn).toBe('حجز موعد سريع');
      expect(DICTIONARIES.eg.reception?.noPatientsYet).toBe('مفيش مرضى مسجلين لحد دلوقتي');
    });

    it('defines tabCalendar, quickAppointmentBtn, and noPatientsYet for Saudi Arabia (sa)', () => {
      expect(DICTIONARIES.sa.reception?.tabCalendar).toBe('التقويم وسعة الأطباء');
      expect(DICTIONARIES.sa.reception?.quickAppointmentBtn).toBe('حجز موعد سريع');
      expect(DICTIONARIES.sa.reception?.noPatientsYet).toBe('لا يوجد مرضى مسجلين حتى الآن');
    });

    it('defines tabCalendar, quickAppointmentBtn, and noPatientsYet for English (en)', () => {
      expect(DICTIONARIES.en.reception?.tabCalendar).toBe('Calendar & Capacity');
      expect(DICTIONARIES.en.reception?.quickAppointmentBtn).toBe('Quick Appointment');
      expect(DICTIONARIES.en.reception?.noPatientsYet).toBe('No registered patients found yet');
    });
  });

  describe('Appointments Desk Dictionaries (T001, T010)', () => {
    it('provides consistent bilingual copy for desk actions and tabs', () => {
      const arDesk = APPOINTMENTS_COPY.ar.desk;
      const enDesk = APPOINTMENTS_COPY.en.desk;

      expect(arDesk.quickAppointmentBtn).toBe('حجز موعد سريع');
      expect(enDesk.quickAppointmentBtn).toBe('Quick Appointment');

      expect(arDesk.tabDirectory).toBe('جدول وقائمة المواعيد');
      expect(enDesk.tabDirectory).toBe('Appointments Schedule');

      expect(arDesk.tabCalendar).toBe('التقويم وسعة الأطباء');
      expect(enDesk.tabCalendar).toBe('Calendar & Capacity');

      expect(arDesk.tabBooking).toBe('استمارة الحجز الكاملة');
      expect(enDesk.tabBooking).toBe('Book New Appointment');
    });
  });

  describe('QuickBookingForm Localization (T003 - T006)', () => {
    it('formats total duration badge in Arabic and English', () => {
      expect(APPOINTMENTS_COPY.ar.quickBooking.totalDurationBadge(45)).toBe('إجمالي المدة: 45 دقيقة');
      expect(APPOINTMENTS_COPY.en.quickBooking.totalDurationBadge(45)).toBe('Total Duration: 45 mins');
    });

    it('provides bilingual active package entitlement indicators', () => {
      const arPkg = APPOINTMENTS_COPY.ar.quickBooking.activePackageBanner;
      const enPkg = APPOINTMENTS_COPY.en.quickBooking.activePackageBanner;

      expect(arPkg.title('باقة كيتو')).toBe('باقة نشطة للمريض: باقة كيتو');
      expect(enPkg.title('Keto Package')).toBe('Active Patient Package: Keto Package');

      expect(arPkg.activeBadge).toBe('سارية');
      expect(enPkg.activeBadge).toBe('Active');

      expect(arPkg.quotasLabel('3/5')).toBe('رصيد الجلسات: 3/5');
      expect(enPkg.quotasLabel('3/5')).toBe('Session Balance: 3/5');

      expect(arPkg.deductOption).toBe('خصم من رصيد الباقة (0 ج.م)');
      expect(enPkg.deductOption).toBe('Deduct from package balance (0 EGP)');
    });

    it('provides bilingual Add-ons Accordion and summary copy', () => {
      const arAddons = APPOINTMENTS_COPY.ar.quickBooking.addons;
      const enAddons = APPOINTMENTS_COPY.en.quickBooking.addons;

      expect(arAddons.selectedCountBadge(2)).toBe('2 مختارة');
      expect(enAddons.selectedCountBadge(2)).toBe('2 selected');

      expect(arAddons.totalAddedSummary(30, 200)).toBe('إجمالي مضاف: +30 دقيقة · +200 ج.م');
      expect(enAddons.totalAddedSummary(30, 200)).toBe('Total added: +30 mins · +200 EGP');

      expect(arAddons.durationMins(15)).toBe('15 دقيقة');
      expect(enAddons.durationMins(15)).toBe('15 mins');

      expect(arAddons.feeAmount(150)).toBe('+150 ج.م');
      expect(enAddons.feeAmount(150)).toBe('+150 EGP');
    });

    it('provides bilingual summary card and submission text', () => {
      const arSummary = APPOINTMENTS_COPY.ar.quickBooking.summary;
      const enSummary = APPOINTMENTS_COPY.en.quickBooking.summary;

      expect(arSummary.durationUnit).toBe('د');
      expect(enSummary.durationUnit).toBe('m');

      expect(arSummary.packageCoveredNotice).toBe('0 EGP (مغطى بالباقة)');
      expect(enSummary.packageCoveredNotice).toBe('0 EGP (Covered by package)');

      expect(arSummary.submittingBtn).toBe('جاري تأكيد وتسجيل الحجز...');
      expect(enSummary.submittingBtn).toBe('Confirming appointment booking...');
    });
  });

  describe('FinancialPaymentControl Localization (T007 - T009)', () => {
    it('translates all supported payment modes in Arabic and English', () => {
      const arModes = APPOINTMENTS_COPY.ar.paymentControl.modes;
      const enModes = APPOINTMENTS_COPY.en.paymentControl.modes;

      expect(arModes.Cash).toBe('نقدي (كاش)');
      expect(enModes.Cash).toBe('Cash');

      expect(arModes.Card).toBe('فيزا / POS');
      expect(enModes.Card).toBe('Card / POS');

      expect(arModes['Credit Card']).toBe('فيزا / POS');
      expect(enModes['Credit Card']).toBe('Card / POS');

      expect(arModes.InstaPay).toBe('إنستاباي');
      expect(enModes.InstaPay).toBe('InstaPay');

      expect(arModes['Vodafone Cash']).toBe('فودافون كاش');
      expect(enModes['Vodafone Cash']).toBe('Vodafone Cash');

      expect(arModes['Bank Transfer']).toBe('تحويل بنكي');
      expect(enModes['Bank Transfer']).toBe('Bank Transfer');

      expect(arModes.Insurance).toBe('تأمين طبي');
      expect(enModes.Insurance).toBe('Medical Insurance');
    });

    it('provides localized payment timing options and descriptions', () => {
      const arTiming = APPOINTMENTS_COPY.ar.paymentControl.timingOptions;
      const enTiming = APPOINTMENTS_COPY.en.paymentControl.timingOptions;

      expect(arTiming.immediate.title).toBe('سداد فوري الآن');
      expect(enTiming.immediate.title).toBe('Pay Immediately');

      expect(arTiming.later.title).toBe('تحصيل لاحقاً (مكتب)');
      expect(enTiming.later.title).toBe('Collect Later (Desk)');

      expect(arTiming.insurance.title).toBe('تأمين صحي');
      expect(enTiming.insurance.title).toBe('Health Insurance');

      expect(arTiming.free.title).toBe('مجاني (إعادة كشف)');
      expect(enTiming.free.title).toBe('Complimentary (Follow-up)');
    });

    it('provides localized insurance and reference input placeholders', () => {
      const arIns = APPOINTMENTS_COPY.ar.paymentControl.insuranceSection;
      const enIns = APPOINTMENTS_COPY.en.paymentControl.insuranceSection;

      expect(arIns.companyLabel).toBe('شركة التأمين');
      expect(enIns.companyLabel).toBe('Insurance Company');

      expect(arIns.policyLabel).toBe('رقم البوليصة / الكارت');
      expect(enIns.policyLabel).toBe('Policy / Card Number');

      expect(arIns.copayLabel).toBe('نسبة التحمل (كوباي ج.م)');
      expect(enIns.copayLabel).toBe('Copay Amount (EGP)');

      const arRef = APPOINTMENTS_COPY.ar.paymentControl.referenceSection;
      const enRef = APPOINTMENTS_COPY.en.paymentControl.referenceSection;

      expect(arRef.optionalBadge).toBe('اختياري');
      expect(enRef.optionalBadge).toBe('Optional');
    });

    it('provides localized ledger metrics and status tags', () => {
      const arLedger = APPOINTMENTS_COPY.ar.paymentControl.ledger;
      const enLedger = APPOINTMENTS_COPY.en.paymentControl.ledger;

      expect(arLedger.title).toBe('المعاملات المالية و التحصيل');
      expect(enLedger.title).toBe('Financial Transactions & Billing');

      expect(arLedger.statuses.paid).toBe('مدفوع بالكامل');
      expect(enLedger.statuses.paid).toBe('Fully Paid');

      expect(arLedger.statuses.partiallyPaid).toBe('مدفوع جزئياً');
      expect(enLedger.statuses.partiallyPaid).toBe('Partially Paid');

      expect(arLedger.statuses.unpaid).toBe('غير مدفوع (مستحق)');
      expect(enLedger.statuses.unpaid).toBe('Unpaid (Due)');

      expect(arLedger.statuses.insurance).toBe('تأمين طبي');
      expect(enLedger.statuses.insurance).toBe('Medical Insurance');

      expect(arLedger.statuses.free).toBe('مجاني (إعادة)');
      expect(enLedger.statuses.free).toBe('Complimentary (Re-visit)');
    });
  });
});
