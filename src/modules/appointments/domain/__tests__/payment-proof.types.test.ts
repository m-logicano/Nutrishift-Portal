import { describe, it, expect } from 'vitest';
import {
  ManualPaymentChannelSchema,
  ManualPaymentSettingsSchema,
  SubmitPaymentProofInputSchema,
  VerifyPaymentProofInputSchema,
  RejectPaymentProofInputSchema,
} from '../payment-proof.types';

describe('payment-proof.types domain validation', () => {
  it('validates a valid manual payment channel configuration', () => {
    const validChannel = {
      id: 'instapay_primary',
      type: 'instapay',
      nameAr: 'إنستاباي',
      nameEn: 'InstaPay',
      accountIdentifier: 'cibgawad@instapay',
      accountHolderName: 'عيادات نوتري شفت',
      paymentUrl: 'https://ipn.eg/S/cibgawad/instapay/2kWXjy',
      qrCodeUrl: '/images/payments/instapay-qr.jpg',
      instructionsAr: 'قم بالتحويل عبر إنستاباي',
      instructionsEn: 'Transfer via InstaPay',
      active: true,
      displayOrder: 1,
    };

    const parsed = ManualPaymentChannelSchema.safeParse(validChannel);
    expect(parsed.success).toBe(true);
  });

  it('rejects invalid channel type', () => {
    const invalidChannel = {
      id: 'crypto_1',
      type: 'bitcoin',
      nameAr: 'بيتكوين',
      nameEn: 'Bitcoin',
      accountIdentifier: '0x123',
      accountHolderName: 'Someone',
      instructionsAr: 'test',
      instructionsEn: 'test',
    };

    const parsed = ManualPaymentChannelSchema.safeParse(invalidChannel);
    expect(parsed.success).toBe(false);
  });

  it('validates manual payment settings with default channels', () => {
    const settings = {
      enabled: true,
      channels: [
        {
          id: 'voda_1',
          type: 'vodafone_cash',
          nameAr: 'فودافون كاش',
          nameEn: 'Vodafone Cash',
          accountIdentifier: '01012345678',
          accountHolderName: 'العيادة',
          instructionsAr: 'تحويل كاش',
          instructionsEn: 'Cash transfer',
          active: true,
          displayOrder: 1,
        },
      ],
    };

    const parsed = ManualPaymentSettingsSchema.safeParse(settings);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.channels).toHaveLength(1);
    }
  });

  it('validates patient payment proof submission input', () => {
    const submission = {
      appointmentId: 'APT-2026-0001',
      channelId: 'instapay_primary',
      transactionRef: 'IP-987654321',
      senderPhone: '01012345678',
      amount: 400,
      notes: 'تم التحويل من حساب البنك الأهلي',
    };

    const parsed = SubmitPaymentProofInputSchema.safeParse(submission);
    expect(parsed.success).toBe(true);
  });

  it('rejects submission with negative or zero amount', () => {
    const invalidSubmission = {
      appointmentId: 'APT-2026-0001',
      channelId: 'instapay_primary',
      transactionRef: 'IP-987654321',
      amount: 0,
    };

    const parsed = SubmitPaymentProofInputSchema.safeParse(invalidSubmission);
    expect(parsed.success).toBe(false);
  });

  it('validates reception verification and rejection inputs', () => {
    const verifyInput = {
      appointmentId: 'APT-2026-0001',
      reconciledAmount: 400,
      notes: 'تمت مراجعة كشف الحساب البنكي',
    };
    expect(VerifyPaymentProofInputSchema.safeParse(verifyInput).success).toBe(true);

    const rejectInput = {
      appointmentId: 'APT-2026-0001',
      reason: 'رقم المعاملة غير صحيح ولم يتم استلام المبلغ في الحساب',
    };
    expect(RejectPaymentProofInputSchema.safeParse(rejectInput).success).toBe(true);

    const invalidReject = {
      appointmentId: 'APT-2026-0001',
      reason: 'no', // too short
    };
    expect(RejectPaymentProofInputSchema.safeParse(invalidReject).success).toBe(false);
  });
});
