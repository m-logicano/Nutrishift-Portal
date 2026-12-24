import { z } from 'zod';
import { PATIENT_PRIMARY_GOALS } from '@/config/clinical-profile';
import { WORKFLOW_DOMAIN_EVENTS } from '@/config/workflows';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';

export const ExaminationCompletedPayloadSchema = z.object({
  appointmentId: z.string().min(1),
  patientId: z.string().min(1),
  patientName: z.string(),
  patientPhone: z.string().nullable(),
  patientEmail: z.string().nullable(),
  patientSex: z.enum(['male', 'female', 'other']).nullable(),
  patientSexRaw: z.string().nullable(),
  practitionerId: z.string().nullable(),
  practitionerName: z.string().nullable(),
  appointmentType: z.string().nullable(),
  examinationEndTime: z.string().nullable(),
  primaryGoal: z.enum(PATIENT_PRIMARY_GOALS).nullable(),
  targetWeightKg: z.number().nullable(),
  currentWeightKg: z.number().nullable(),
  weightDeltaKg: z.number().nullable(),
  inferredGoal: z.enum(['weight_loss', 'weight_gain', 'maintenance']).nullable(),
  clinicalConditionTags: z.array(z.string()),
});

export type ExaminationCompletedPayload = z.infer<typeof ExaminationCompletedPayloadSchema>;

/**
 * Registers Appointments domain workflow triggers.
 * Strictly imports only from `src/modules/workflows/domain/contracts`.
 */
export function registerAppointmentsWorkflowActions(registry: IWorkflowRegistry): void {
  registry.registerTrigger({
    event: WORKFLOW_DOMAIN_EVENTS.APPOINTMENT_EXAMINATION_COMPLETED,
    module: 'appointments',
    label: 'Examination Completed',
    description:
      'Fires once when a clinical appointment transitions to Closed / Completed with hydrated patient goal, sex, and vitals.',
    payloadSchema: ExaminationCompletedPayloadSchema,
  });
}
