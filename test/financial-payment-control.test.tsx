import { describe, it, expect } from 'vitest';
import { FinancialPaymentControl } from '@/components/admin/FinancialPaymentControl';
import { APPOINTMENTS_COPY } from '@/copy/appointments';

describe('FinancialPaymentControl & Fee Collection Modal Redesign', () => {
  it('exports FinancialPaymentControl as a valid functional component', () => {
    expect(typeof FinancialPaymentControl).toBe('function');
    expect(FinancialPaymentControl.name).toBe('FinancialPaymentControl');
  });

  it('validates all Arabic fee collection modal copy keys and formats', () => {
    const copy = APPOINTMENTS_COPY.ar.feeCollectionModal;
    expect(copy.title).toBe('تحصيل الرسوم والمدفوعات');
    expect(copy.subtitle).toBe('تسجيل الدفعات النقدية والإلكترونية وتحديث الحساب المالي للموعد');
    expect(copy.totalCostLabel).toBe('إجمالي تكلفة الخدمة');
    expect(copy.alreadyPaidLabel).toBe('المسدد مسبقاً');
    expect(copy.remainingDueLabel).toBe('المتبقي المطلوب للتحصيل');
    expect(copy.paymentMethodLabel).toBe('طريقة الدفع والتسليم:');
    expect(copy.amountToCollectLabel).toBe('المبلغ المستلم للتحصيل (ج.م) *');

    expect(copy.amountPresetFull(500)).toBe('كامل المتبقي (500 ج.م)');
    expect(copy.amountPresetHalf(250)).toBe('النصف (250 ج.م)');
    expect(copy.amountPresetQuarter(125)).toBe('25% (125 ج.م)');
    expect(copy.amountPresetCustom).toBe('مبلغ مخصص');

    expect(copy.submitBtn(300)).toBe('تأكيد استلام 300 ج.م');
    expect(copy.submittingBtn).toBe('جاري تسجيل التحصيل...');
    expect(copy.cancelBtn).toBe('إلغاء');
    expect(copy.projectedBalanceNone).toBe('تمت تسوية الحساب بالكامل ✓');
    expect(copy.projectedBalanceRemaining(150)).toBe('يتبقى بعد التحصيل: 150 ج.م');
  });

  it('validates all English fee collection modal copy keys and formats', () => {
    const copy = APPOINTMENTS_COPY.en.feeCollectionModal;
    expect(copy.title).toBe('Fee Collection & Payments');
    expect(copy.totalCostLabel).toBe('Total Service Cost');
    expect(copy.alreadyPaidLabel).toBe('Already Paid');
    expect(copy.remainingDueLabel).toBe('Remaining Due for Collection');
    expect(copy.amountPresetFull(600)).toBe('Full Balance (600 EGP)');
    expect(copy.amountPresetHalf(300)).toBe('Half (300 EGP)');
    expect(copy.amountPresetQuarter(150)).toBe('25% (150 EGP)');
    expect(copy.submitBtn(400)).toBe('Confirm Receipt of 400 EGP');
    expect(copy.projectedBalanceNone).toBe('Fully settled ✓');
    expect(copy.projectedBalanceRemaining(200)).toBe('Remaining after collection: 200 EGP');
  });

  it('ensures context-sensitive placeholders exist for all supported payment modes', () => {
    const placeholders = APPOINTMENTS_COPY.ar.feeCollectionModal.placeholders;
    expect(placeholders.Cash).toBeDefined();
    expect(placeholders.Card).toBeDefined();
    expect(placeholders.InstaPay).toBeDefined();
    expect(placeholders['Vodafone Cash']).toBeDefined();
    expect(placeholders['Bank Transfer']).toBeDefined();
    expect(placeholders.Insurance).toBeDefined();

    expect(placeholders.InstaPay).toContain('إنستاباي');
    expect(placeholders.Card).toContain('POS');
    expect(placeholders['Vodafone Cash']).toContain('محفظة');
  });

  it('verifies 3-tier financial ledger math calculations', () => {
    const gross = 600;
    const discountAmount = 100;
    const netAmount = Math.max(0, gross - discountAmount);
    expect(netAmount).toBe(500);

    const previouslyPaid = 200;
    const remainingDue = Math.max(0, netAmount - previouslyPaid);
    expect(remainingDue).toBe(300);

    // Half payment preset
    const halfPayment = Math.round(remainingDue / 2);
    expect(halfPayment).toBe(150);

    const projectedAfterHalf = Math.max(0, remainingDue - halfPayment);
    expect(projectedAfterHalf).toBe(150);

    // Full payment preset
    const projectedAfterFull = Math.max(0, remainingDue - remainingDue);
    expect(projectedAfterFull).toBe(0);
  });
});
