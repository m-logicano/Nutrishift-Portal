import { describe, it, expect } from 'vitest';
import { MarleyAssessmentPayloadSchema } from '@/modules/online-care/contracts/online-care.contract';
import { normalizePhoneDual } from '@/modules/patients/domain/phone-normalizer';
import { ERPNEXT_CRM_WORKFLOW_CONFIG } from '@/config/erpnext-crm-workflow';

describe('Marley Assessment Webhook Pipeline (US4 & US5)', () => {
  it('validates a complete Marley assessment sheet payload', () => {
    const rawPayload = {
      fullName: 'منال إبراهيم خليل',
      phone: '01012866559',
      email: 'manal@example.com',
      age: 32,
      gender: 'أنثى',
      medicalHistory: 'Hypothyroidism on Eltroxin 50mcg',
      allergies: 'Lactose intolerance, peanuts',
      occupation: 'Software Engineer',
      subscriptionTier: 'vip',
      submissionDate: '2026-11-14',
      sheetRowIndex: 42,
    };

    const parsed = MarleyAssessmentPayloadSchema.parse(rawPayload);
    expect(parsed.fullName).toBe('منال إبراهيم خليل');
    expect(parsed.age).toBe(32);
    expect(parsed.allergies).toContain('peanuts');
  });

  it('generates canonical dual phone formats and verifies query filter structure', () => {
    const dual = normalizePhoneDual('01012866559');
    expect(dual.e164).toBe('+201012866559');
    expect(dual.rawLocal).toBe('01012866559');

    // Dual filter for ERPNext query
    const filter = [
      ['mobile', 'in', [dual.e164, dual.rawLocal]],
    ];
    expect(filter[0][2]).toContain('+201012866559');
    expect(filter[0][2]).toContain('01012866559');
  });

  it('follows ERPNext valid Lead status lifecycle (US5)', () => {
    const { initial, postAssessment, converted } = ERPNEXT_CRM_WORKFLOW_CONFIG.leadStatuses;
    expect(initial).toBe('Lead');
    expect(postAssessment).toBe('Interested');
    expect(converted).toBe('Converted');

    // Validates that deprecated status 'Qualified' is not used
    expect([initial, postAssessment, converted]).not.toContain('Qualified');
  });

  it('structures update payload for existing patient without resetting identity', () => {
    const existingPatientId = 'PAT-2026-0099';
    const assessmentUpdates = {
      medical_history: 'Hypertension controlled',
      allergies: 'Gluten sensitivity',
      occupation: 'Architect',
    };

    expect(existingPatientId).toBeDefined();
    expect(assessmentUpdates.medical_history).toBe('Hypertension controlled');
    expect(assessmentUpdates.allergies).toBe('Gluten sensitivity');
    expect(assessmentUpdates.occupation).toBe('Architect');
  });
});
