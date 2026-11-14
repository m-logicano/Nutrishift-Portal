import { z } from 'zod';

// ==========================================
// 1. Telehealth Session Contracts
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
// 2. Assessment Webhook Contracts (Fillout)
// ==========================================

export const FilloutWebhookPayloadSchema = z.object({
  submissionId: z.string().min(1),
  formId: z.string().min(1),
  formName: z.string().optional(),
  submittedAt: z.string(),
  // URL Params passed from booking/portal
  urlParameters: z
    .object({
      patient_id: z.string().optional(),
      phone: z.string().optional(),
      code: z.string().optional(),
    })
    .optional(),
  // Normalized answers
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
  weeklyCheckins: z.array(CareTaskItemSchema),
  totalPendingCount: z.number().int().nonnegative(),
});

export type CareTaskboardResponse = z.infer<typeof CareTaskboardResponseSchema>;
