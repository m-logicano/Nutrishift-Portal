import { z } from 'zod';
import { CARE_CONFIG } from '@/config/care';

export const VitalsSourceSchema = z.enum([
  'physical-clinic',
  'online-care',
  'inbody_scan',
]);
export type VitalsSource = z.infer<typeof VitalsSourceSchema>;

export const VitalsOriginSchema = z.enum(['staff', 'patient_assessment', 'inbody_scan']);
export type VitalsOrigin = z.infer<typeof VitalsOriginSchema>;

export const VisceralRiskSchema = z.enum(['Normal', 'Elevated', 'High Risk']);
export type VisceralRisk = z.infer<typeof VisceralRiskSchema>;

export const VitalSignsRecordSchema = z.object({
  id: z.string().min(1),
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  patientPhone: z.string().optional(),
  appointmentId: z.string().optional().nullable(),
  recordedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  recordedTime: z.string().optional(),
  recordedBy: z.string().optional(),
  source: VitalsSourceSchema.default('physical-clinic'),
  origin: VitalsOriginSchema.optional(),
  isSelfReported: z.boolean().optional(),
  weightKg: z.number().positive().optional().nullable(),
  heightCm: z.number().positive().optional().nullable(),
  bmi: z.number().positive().optional().nullable(),
  bmiClassification: z.string().optional().nullable(),
  upperWaistCm: z.number().positive().optional().nullable(),
  lowerWaistCm: z.number().positive().optional().nullable(),
  midWaistCm: z.number().positive().optional().nullable(),
  waistToHeightRatio: z.number().positive().optional().nullable(),
  visceralRisk: VisceralRiskSchema.optional().nullable(),
  bpSystolic: z.number().int().positive().optional().nullable(),
  bpDiastolic: z.number().int().positive().optional().nullable(),
  pulse: z.number().int().positive().optional().nullable(),
  spo2: z
    .number()
    .int()
    .min(CARE_CONFIG.vitals.spo2.min)
    .max(CARE_CONFIG.vitals.spo2.max)
    .optional()
    .nullable(),
  respiratoryRate: z.number().int().positive().optional().nullable(),
  temperature: z.number().positive().optional().nullable(),
  rbs: z.number().positive().optional().nullable(),
  notes: z.string().optional().nullable(),
  inbodyAttachmentUrl: z.string().url().optional().nullable(),
  serviceReportId: z.string().optional().nullable(),
  docstatus: z.number().int().optional().nullable(),
  modified: z.string().optional().nullable(),
});
export type VitalSignsRecord = z.infer<typeof VitalSignsRecordSchema>;

export const QuickVitalsInputSchema = z.object({
  patientId: z.string().min(1, 'Patient ID is required'),
  appointmentId: z.string().optional(),
  weightKg: z.number().positive('Weight must be greater than 0'),
  heightCm: z.number().positive('Height must be greater than 0'),
  upperWaistCm: z.number().positive().optional(),
  lowerWaistCm: z.number().positive().optional(),
  midWaistCm: z.number().positive().optional(),
  bpSystolic: z.number().int().positive().optional(),
  bpDiastolic: z.number().int().positive().optional(),
  pulse: z.number().int().positive().optional(),
  spo2: z
    .number()
    .int()
    .min(CARE_CONFIG.vitals.spo2.min)
    .max(CARE_CONFIG.vitals.spo2.max)
    .optional(),
  respiratoryRate: z.number().int().positive().optional(),
  temperature: z.number().positive().optional(),
  rbs: z.number().positive().optional(),
  notes: z.string().optional(),
  inbodyFileUrl: z.string().url().optional(),
});
export type QuickVitalsInput = z.infer<typeof QuickVitalsInputSchema>;

/**
 * Validated payload for updating an existing ERPNext Vital Signs record in place.
 */
export const UpdateQuickVitalsInputSchema = QuickVitalsInputSchema.extend({
  vitalSignsId: z.string().min(1, 'Vital Signs ID is required'),
  expectedModified: z.string().min(1).optional(),
});
export type UpdateQuickVitalsInput = z.infer<typeof UpdateQuickVitalsInputSchema>;

/**
 * Validated payload for permanently deleting a draft ERPNext Vital Signs record.
 */
export const DeleteQuickVitalsInputSchema = z.object({
  vitalSignsId: z.string().trim().min(1, 'Vital Signs ID is required'),
  patientId: z.string().trim().min(1, 'Patient ID is required'),
  expectedModified: z.string().min(1).optional(),
});
export type DeleteQuickVitalsInput = z.infer<typeof DeleteQuickVitalsInputSchema>;
