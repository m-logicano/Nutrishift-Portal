import { describe, it, expect } from 'vitest';
import {
  TelehealthSessionSchema,
  FilloutWebhookPayloadSchema,
  CareTaskItemSchema,
  AssessmentAuditItemSchema,
} from '@/modules/online-care/contracts/online-care.contract';

describe('Online Care Contracts', () => {
  describe('TelehealthSessionSchema', () => {
    it('validates a valid telehealth session with default status and tier', () => {
      const validData = {
        appointmentId: 'APPT-2026-001',
        patientId: 'PAT-001',
        patientName: 'سارة أحمد',
        patientPhone: '01012345678',
        practitionerId: 'dr-mahmoud-mostafa',
        practitionerName: 'د. محمود مصطفى',
        appointmentDate: '2026-11-11',
        slotStartTime: '14:00',
        durationMinutes: 45,
        meetingLink: 'https://meet.google.com/abc-defg-hij',
      };

      const parsed = TelehealthSessionSchema.parse(validData);
      expect(parsed.patientTier).toBe('free');
      expect(parsed.status).toBe('Scheduled');
      expect(parsed.durationMinutes).toBe(45);
      expect(parsed.meetingLink).toBe('https://meet.google.com/abc-defg-hij');
    });

    it('rejects an invalid meetingLink URL', () => {
      const invalidData = {
        appointmentId: 'APPT-2026-002',
        patientId: 'PAT-002',
        patientName: 'خالد عمر',
        patientPhone: '01098765432',
        practitionerId: 'dr-mahmoud-mostafa',
        practitionerName: 'د. محمود مصطفى',
        appointmentDate: '2026-11-11',
        slotStartTime: '15:00',
        meetingLink: 'not-a-valid-url',
      };

      expect(() => TelehealthSessionSchema.parse(invalidData)).toThrow();
    });
  });

  describe('FilloutWebhookPayloadSchema', () => {
    it('validates a standard Fillout submission payload', () => {
      const payload = {
        submissionId: 'sub_xyz123',
        formId: 'evu5SnvQzaus',
        formName: '1 -Primary assessment survey',
        submittedAt: '2026-11-11T12:00:00Z',
        urlParameters: {
          patient_id: 'PAT-001',
          phone: '01012345678',
        },
        questions: [
          { id: 'kv37', name: 'Height (cm)', type: 'Number', value: 175 },
          { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'Weight (kg)', type: 'Number', value: 82.5 },
        ],
      };

      const parsed = FilloutWebhookPayloadSchema.parse(payload);
      expect(parsed.submissionId).toBe('sub_xyz123');
      expect(parsed.questions).toHaveLength(2);
      expect(parsed.urlParameters?.patient_id).toBe('PAT-001');
    });
  });

  describe('CareTaskItemSchema', () => {
    it('validates a meal plan due task', () => {
      const task = {
        taskId: 'TASK-001',
        patientId: 'PAT-001',
        patientName: 'مريم علي',
        patientPhone: '01123456789',
        tier: 'comprehensive' as const,
        taskType: 'meal_plan_due' as const,
        dueDate: '2026-11-13',
        priority: 'high' as const,
        status: 'pending' as const,
      };

      const parsed = CareTaskItemSchema.parse(task);
      expect(parsed.tier).toBe('comprehensive');
      expect(parsed.priority).toBe('high');
      expect(parsed.status).toBe('pending');
    });
  });

  describe('AssessmentAuditItemSchema', () => {
    it('validates an assessment item with computed BMI', () => {
      const item = {
        assessmentId: 'ASSESS-001',
        patientId: 'PAT-001',
        patientName: 'سارة أحمد',
        patientPhone: '01012345678',
        submittedAt: '2026-11-11T10:00:00Z',
        status: 'submitted' as const,
        vitals: {
          heightCm: 165,
          weightKg: 70,
          bmi: 25.7,
          age: 29,
          gender: 'Female',
        },
        responsesSummary: {
          goal: 'Weight Loss',
          habits: 'Snacks late at night',
        },
      };

      const parsed = AssessmentAuditItemSchema.parse(item);
      expect(parsed.vitals.bmi).toBe(25.7);
      expect(parsed.status).toBe('submitted');
    });
  });
});
