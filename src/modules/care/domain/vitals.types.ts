import { z } from 'zod';

export const VitalsSourceSchema = z.enum([
  'physical-clinic',
  'online-care',
  'inbody_scan',
]);
export type VitalsSource = z.infer<typeof VitalsSourceSchema>;

export const VisceralRiskSchema = z.enum(['Normal', 'Elevated', 'High Risk']);
export type VisceralRisk = z.infer<typeof VisceralRiskSchema>;

export const VitalSignsRecordSchema = z.object({
  id: z.string().min(1),
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  patientPhone: z.string().optional(),
  recordedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  recordedTime: z.string().optional(),
  recordedBy: z.string().optional(),
  source: VitalsSourceSchema.default('physical-clinic'),
  weightKg: z.number().positive().optional().nullable(),
  heightCm: z.number().positive().optional().nullable(),
  bmi: z.number().positive().optional().nullable(),
  bmiClassification: z.string().optional().nullable(),
  upperWaistCm: z.number().positive().optional().nullable(),
  lowerWaistCm: z.number().positive().optional().nullable(),
  waistToHeightRatio: z.number().positive().optional().nullable(),
  visceralRisk: VisceralRiskSchema.optional().nullable(),
  bpSystolic: z.number().int().positive().optional().nullable(),
  bpDiastolic: z.number().int().positive().optional().nullable(),
  notes: z.string().optional().nullable(),
  inbodyAttachmentUrl: z.string().url().optional().nullable(),
});
export type VitalSignsRecord = z.infer<typeof VitalSignsRecordSchema>;

export const QuickVitalsInputSchema = z.object({
  patientId: z.string().min(1, 'Patient ID is required'),
  weightKg: z.number().positive('Weight must be greater than 0'),
  heightCm: z.number().positive('Height must be greater than 0'),
  upperWaistCm: z.number().positive().optional(),
  lowerWaistCm: z.number().positive().optional(),
  bpSystolic: z.number().int().positive().optional(),
  bpDiastolic: z.number().int().positive().optional(),
  notes: z.string().optional(),
  inbodyFileUrl: z.string().url().optional(),
});
export type QuickVitalsInput = z.infer<typeof QuickVitalsInputSchema>;
