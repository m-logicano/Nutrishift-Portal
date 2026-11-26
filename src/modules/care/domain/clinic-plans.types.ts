import { z } from 'zod';

export const ClinicNutritionPlanSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  fileUrl: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string().optional().nullable(),
  category: z.literal('Diet Plan').default('Diet Plan'),
  status: z.enum(['approved', 'pending_review', 'archived']).default('approved'),
  notes: z.string().optional().nullable(),
  creation: z.string(),
  uploaderEmail: z.string().optional().nullable(),
  fileSize: z.number().optional().nullable(),
});

export type ClinicNutritionPlan = z.infer<typeof ClinicNutritionPlanSchema>;

export const UploadPlanFormValuesSchema = z.object({
  patientId: z.string().min(1, 'Patient is required'),
  patientName: z.string().optional(),
  patientPhone: z.string().optional(),
  notes: z.string().max(1000).optional(),
  taskId: z.string().optional(),
});

export type UploadPlanFormValues = z.infer<typeof UploadPlanFormValuesSchema>;

export const DeleteClinicPlanSchema = z.object({
  planId: z.string().min(1, 'Plan ID is required'),
  patientId: z.string().min(1, 'Patient ID is required'),
  reason: z.string().max(250).optional(),
});

export type DeleteClinicPlanInput = z.infer<typeof DeleteClinicPlanSchema>;
