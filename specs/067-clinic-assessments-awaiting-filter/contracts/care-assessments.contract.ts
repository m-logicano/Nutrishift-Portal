import { z } from 'zod';
import {
  DispatchStatusSchema,
  AssessmentStatusSchema,
} from '@/modules/assessments/domain/assessment.types';

export const CareAssessmentQueueItemSchema = z.object({
  name: z.string(),
  id: z.string().optional(),
  assessment_name: z.string().optional(),
  assessment_date: z.string().optional(),
  patient: z.string().nullable(),
  patientName: z.string().nullable().optional(),
  patientPhone: z.string().nullable().optional(),
  customer: z.string().nullable().optional(),
  appointment: z.string().nullable().optional(),
  status: z.union([AssessmentStatusSchema, z.literal('Sent_Awaiting')]),
  weight_kg: z.number().nullable().optional(),
  height_cm: z.number().nullable().optional(),
  bmi: z.number().nullable().optional(),
  conflictReason: z.string().nullable().optional(),
  warnings: z.array(z.string()).optional(),
  clinicalFlags: z.record(z.string(), z.boolean()).optional(),
  version: z.number().optional(),

  // Awaiting Dispatch Details
  isDispatchedAwaiting: z.boolean().optional(),
  dispatchStatus: DispatchStatusSchema.optional(),
  assessmentUrl: z.string().optional(),
  formId: z.string().optional(),
});

export type CareAssessmentQueueItem = z.infer<typeof CareAssessmentQueueItemSchema>;
