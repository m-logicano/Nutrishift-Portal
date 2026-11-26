import { z } from 'zod';

export const ClinicNutritionPlanSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  fileUrl: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string().optional().nullable(),
  category: z.literal('Diet Plan'),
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

export interface ClinicPlansWorkspaceProps {
  initialPlans: ClinicNutritionPlan[];
  initialDueTasks: Array<{
    taskId: string;
    patientId: string;
    patientName: string;
    patientPhone: string;
    tier: string;
    taskType: 'meal_plan_due';
    dueDate: string;
    priority: 'urgent' | 'high' | 'medium' | 'low';
    status: 'pending' | 'in_progress' | 'completed';
  }>;
}
