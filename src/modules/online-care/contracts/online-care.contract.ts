import { z } from 'zod';
import crypto from 'crypto';

// ==========================================
// 1. Online-Care Session Contracts (with legacy schema alias preserved)
// ==========================================

export const TelehealthSessionSchema = z.object({
  appointmentId: z.string().min(1),
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  patientPhone: z.string().min(8),
  patientTier: z.enum(['free', 'basic', 'starter', 'comprehensive', 'intensive', 'vip', 'elite']).default('free'),
  practitionerId: z.string().min(1),
  practitionerName: z.string().min(1),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  durationMinutes: z.number().int().positive().default(30),
  meetingLink: z.string().url().optional(),
  status: z.enum(['Scheduled', 'Waiting_Room', 'In_Call', 'Completed', 'Missed']).default('Scheduled'),
  latestAssessmentId: z.string().optional(),
  notes: z.string().optional(),
});

export type TelehealthSession = z.infer<typeof TelehealthSessionSchema>;

export const TelehealthDayViewResponseSchema = z.object({
  date: z.string(),
  totalSessions: z.number().int().nonnegative(),
  completedSessions: z.number().int().nonnegative(),
  upcomingSessions: z.number().int().nonnegative(),
  sessions: z.array(TelehealthSessionSchema),
});

export type TelehealthDayViewResponse = z.infer<typeof TelehealthDayViewResponseSchema>;

// ==========================================
// 2. Assessment Webhook & Audit Contracts (Fillout)
// ==========================================

export const FilloutWebhookPayloadSchema = z.object({
  submissionId: z.string().min(1),
  formId: z.string().min(1),
  formName: z.string().optional(),
  submittedAt: z.string(),
  urlParameters: z
    .object({
      patient_id: z.string().optional(),
      phone: z.string().optional(),
      code: z.string().optional(),
    })
    .optional(),
  questions: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      type: z.string(),
      value: z.unknown(),
    })
  ),
  rawPayload: z.record(z.string(), z.unknown()).optional(),
});

export type FilloutWebhookPayload = z.infer<typeof FilloutWebhookPayloadSchema>;

export const AssessmentIngestionResultSchema = z.object({
  success: z.boolean(),
  assessmentId: z.string().optional(),
  patientId: z.string().optional(),
  vitalsCreated: z.boolean().default(false),
  googleSheetsAppended: z.boolean().default(false),
  error: z.string().optional(),
});

export type AssessmentIngestionResult = z.infer<typeof AssessmentIngestionResultSchema>;

export const AssessmentAuditItemSchema = z.object({
  assessmentId: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string(),
  submittedAt: z.string(),
  status: z.enum(['submitted', 'in_review', 'approved', 'conflict']),
  conflictReason: z.string().optional(),
  vitals: z.object({
    heightCm: z.number().nullable().optional(),
    weightKg: z.number().nullable().optional(),
    bmi: z.number().nullable().optional(),
    age: z.number().nullable().optional(),
    gender: z.string().nullable().optional(),
  }),
  responsesSummary: z.record(z.string(), z.unknown()),
  rawResponseJson: z.string().optional(),
});

export type AssessmentAuditItem = z.infer<typeof AssessmentAuditItemSchema>;

// ==========================================
// 3. Asynchronous Care Taskboard Contracts
// ==========================================

export const CareTaskItemSchema = z.object({
  taskId: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string(),
  tier: z.enum(['basic', 'comprehensive', 'intensive', 'vip']),
  taskType: z.enum(['new_assessment_audit', 'meal_plan_due', 'weekly_checkin', 'whatsapp_escalation']),
  dueDate: z.string(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  assignedPractitionerId: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  status: z.enum(['pending', 'in_progress', 'completed']),
});

export type CareTaskItem = z.infer<typeof CareTaskItemSchema>;

export const CareTaskboardResponseSchema = z.object({
  pendingAssessments: z.array(CareTaskItemSchema),
  mealPlansDue: z.array(CareTaskItemSchema),
  weeklyCheckinsDue: z.array(CareTaskItemSchema),
});

export type CareTaskboardResponse = z.infer<typeof CareTaskboardResponseSchema>;

// ==========================================
// 4. ERPNext Patient Lifecycle & Marley CRM Contracts
// ==========================================

export const PatientLifecycleStateSchema = z.enum([
  'New',
  'Intake Sent',
  'Under Follow-up',
  'Graduated',
  'Paused',
]);

export type PatientLifecycleState = z.infer<typeof PatientLifecycleStateSchema>;

export const PatientLifecycleActionSchema = z.enum([
  'Start Intake',
  'Begin Follow-up',
  'Graduate',
  'Pause',
  'Resume',
]);

export type PatientLifecycleAction = z.infer<typeof PatientLifecycleActionSchema>;

export const MarleyAssessmentPayloadSchema = z.object({
  fullName: z.string().min(1),
  phone: z.string().min(8),
  email: z.string().email().optional(),
  age: z.number().int().positive().optional(),
  gender: z.string().optional(),
  medicalHistory: z.string().optional(),
  allergies: z.string().optional(),
  occupation: z.string().optional(),
  subscriptionTier: z.string().optional(),
  submissionDate: z.string().optional(),
  intakeHash: z.string().optional(),
  sheetRowIndex: z.number().int().positive().optional(),
  answers: z.record(z.string(), z.unknown()).optional(),
});

export type MarleyAssessmentPayload = z.infer<typeof MarleyAssessmentPayloadSchema>;

export const PatientAssignmentNotificationSchema = z.object({
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  mobile: z.string().min(8),
  assignedDoctorEmail: z.string().email(),
  subscriptionTier: z.string().optional(),
  deskUrl: z.string().url().optional(),
});

export type PatientAssignmentNotification = z.infer<typeof PatientAssignmentNotificationSchema>;

/**
 * Computes deterministic MD5 hash for intake assessment deduplication.
 */
export function computeIntakeDedupHash(
  phone: string,
  email?: string | null,
  submissionDate?: string | null
): string {
  const normPhone = (phone || '').replace(/[^0-9]/g, '');
  const normEmail = (email || '').trim().toLowerCase();
  const normDate = (submissionDate || '').trim();
  const raw = `${normPhone}:${normEmail}:${normDate}`;
  return crypto.createHash('md5').update(raw).digest('hex');
}


