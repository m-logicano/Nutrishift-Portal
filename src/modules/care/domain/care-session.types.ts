import { z } from 'zod';

// ==========================================
// 1. Modality & Status Literals
// ==========================================

export const CareModalitySchema = z.enum(['online-care', 'physical-clinic']);
export type CareModality = z.infer<typeof CareModalitySchema>;

export const CareSessionStatusSchema = z.enum([
  'scheduled',
  'waiting',
  'in_consultation',
  'completed',
  'no_show',
]);
export type CareSessionStatus = z.infer<typeof CareSessionStatusSchema>;

export const SubscriptionTierSchema = z.enum([
  'free',
  'basic',
  'comprehensive',
  'intensive',
  'vip',
]);
export type SubscriptionTier = z.infer<typeof SubscriptionTierSchema>;

// ==========================================
// 2. Base Care Session Schema
// ==========================================

export const BaseCareSessionSchema = z.object({
  id: z.string().min(1),
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  patientPhone: z.string().min(6),
  practitionerId: z.string().min(1),
  practitionerName: z.string().min(1),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  durationMinutes: z.number().int().positive().default(30),
  status: CareSessionStatusSchema.default('scheduled'),
  notes: z.string().optional(),
  linkedAssessmentId: z.string().optional(),
});

// ==========================================
// 3. Online Care Session Schema
// ==========================================

export const OnlineCareSessionSchema = BaseCareSessionSchema.extend({
  modality: z.literal('online-care'),
  meetingLink: z.string().url().optional(),
  subscriptionTier: SubscriptionTierSchema.default('free'),
});
export type OnlineCareSession = z.infer<typeof OnlineCareSessionSchema>;

// ==========================================
// 4. Physical Clinic Session Schema
// ==========================================

export const ClinicCareSessionSchema = BaseCareSessionSchema.extend({
  modality: z.literal('physical-clinic'),
  branchId: z.string().min(1),
  branchName: z.string().min(1),
  examinationRoom: z.string().optional(),
  queueSequence: z.number().int().positive().optional(),
  checkInTimestamp: z.string().optional(),
});
export type ClinicCareSession = z.infer<typeof ClinicCareSessionSchema>;

// ==========================================
// 5. Discriminated Union
// ==========================================

export const CareSessionSchema = z.discriminatedUnion('modality', [
  OnlineCareSessionSchema,
  ClinicCareSessionSchema,
]);
export type CareSession = z.infer<typeof CareSessionSchema>;

export const CareDayViewResponseSchema = z.object({
  date: z.string(),
  modality: CareModalitySchema,
  totalSessions: z.number().int().nonnegative(),
  completedSessions: z.number().int().nonnegative(),
  upcomingSessions: z.number().int().nonnegative(),
  sessions: z.array(CareSessionSchema),
});
export type CareDayViewResponse = z.infer<typeof CareDayViewResponseSchema>;
