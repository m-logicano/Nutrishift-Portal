import { describe, it, expect } from 'vitest';
import { RejectReferralInputSchema, CloseReferralLoopInputSchema, AcceptReferralInputSchema } from '../referral.types';

describe('Referral Triage & Closed Loop State Schemas', () => {
  it('validates accept referral input payload', () => {
    const valid = {
      referralId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      notes: 'تم التواصل مع المريض وجارٍ التنسيق للحضور',
    };
    const parsed = AcceptReferralInputSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });

  it('rejects an invalid referralId (not uuid) on accept', () => {
    const invalid = {
      referralId: 'not-a-valid-uuid',
      notes: 'ملاحظة',
    };
    const parsed = AcceptReferralInputSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it('requires rejection reason of at least 5 characters', () => {
    const invalid = {
      referralId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      rejectionReason: 'لا', // Only 2 chars
    };
    const parsed = RejectReferralInputSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);

    const valid = {
      referralId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      rejectionReason: 'عدم توفر سرير شاغر بالعناية المركزة حالياً',
    };
    const parsedValid = RejectReferralInputSchema.safeParse(valid);
    expect(parsedValid.success).toBe(true);
  });

  it('validates close-loop payload with findings summary', () => {
    const valid = {
      referralId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      findingsSummary: 'تم إجراء فحص الأشعة السينية وتبين وجود كسر ملتئم جزئياً مع التوصية بجبيرة لمدة أسبوعين',
      findingsDocumentUrl: 'https://files.nutrishift.com/reports/xray-123.pdf',
    };
    const parsed = CloseReferralLoopInputSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });
});
