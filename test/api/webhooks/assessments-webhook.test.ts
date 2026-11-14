import { describe, it, expect } from 'vitest';
import { extractVitalsFromQuestions } from '@/app/api/webhooks/assessments/route';
import { FilloutWebhookPayloadSchema } from '@/modules/online-care/contracts/online-care.contract';

describe('Fillout Assessment Webhook Ingestion', () => {
  describe('extractVitalsFromQuestions', () => {
    it('correctly extracts height, weight, age, and computes BMI', () => {
      const questions = [
        { id: 'kv37', name: 'كم طولك الحالي بالسنتيمتر؟', type: 'Number', value: 170 },
        { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'كم وزنك الحالي بالكيلوجرام؟', type: 'Number', value: 68 },
        { id: 'qg1B5gzqfYsoYd3uQFMup1', name: 'كم عمرك؟', type: 'Number', value: 30 },
        { id: 'q_gender', name: 'النوع / الجنس', type: 'Dropdown', value: 'أنثى' },
      ];

      const vitals = extractVitalsFromQuestions(questions);

      expect(vitals.heightCm).toBe(170);
      expect(vitals.weightKg).toBe(68);
      expect(vitals.age).toBe(30);
      expect(vitals.gender).toBe('Female');

      // BMI = 68 / (1.70 * 1.70) = 68 / 2.89 = 23.5
      expect(vitals.bmi).toBe(23.5);
    });

    it('handles string numbers with units gracefully', () => {
      const questions = [
        { id: 'kv37', name: 'Height', type: 'ShortAnswer', value: '180 cm' },
        { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'Weight', type: 'ShortAnswer', value: '81.0 kg' },
        { id: 'q_gender', name: 'Gender', type: 'Dropdown', value: 'male' },
      ];

      const vitals = extractVitalsFromQuestions(questions);

      expect(vitals.heightCm).toBe(180);
      expect(vitals.weightKg).toBe(81);
      expect(vitals.gender).toBe('Male');

      // BMI = 81 / (1.80 * 1.80) = 81 / 3.24 = 25.0
      expect(vitals.bmi).toBe(25.0);
    });

    it('returns null for missing vitals', () => {
      const questions = [
        { id: 'random_q1', name: 'ما هي أهدافك؟', type: 'LongAnswer', value: 'خسارة الوزن' },
      ];

      const vitals = extractVitalsFromQuestions(questions);

      expect(vitals.heightCm).toBeNull();
      expect(vitals.weightKg).toBeNull();
      expect(vitals.bmi).toBeNull();
      expect(vitals.age).toBeNull();
      expect(vitals.gender).toBeNull();
    });
  });

  describe('Payload Schema Validation', () => {
    it('validates a complete Fillout webhook payload with urlParameters', () => {
      const rawPayload = {
        submissionId: 'sub_test_998877',
        formId: 'evu5SnvQzaus',
        formName: '1 -Primary assessment survey',
        submittedAt: '2026-11-11T09:30:00Z',
        urlParameters: {
          patient_id: 'PAT-2026-0042',
          phone: '01012345678',
        },
        questions: [
          { id: 'kv37', name: 'الطول', type: 'Number', value: 165 },
          { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'الوزن', type: 'Number', value: 75 },
        ],
      };

      const result = FilloutWebhookPayloadSchema.safeParse(rawPayload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.submissionId).toBe('sub_test_998877');
        expect(result.data.urlParameters?.patient_id).toBe('PAT-2026-0042');
      }
    });
  });
});
