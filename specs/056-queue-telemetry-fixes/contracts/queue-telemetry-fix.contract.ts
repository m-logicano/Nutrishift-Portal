/**
 * Feature 056 Contracts: Queue Telemetry Accuracy, Active Shift Window Resolution & Fail-Loud Boundaries
 * Note: Canonical TS interfaces live in src/modules/appointments/domain/ to avoid runtime deps on specs/.
 */

import { z } from 'zod';

export const WorkingWindowSchema = z.object({
  fromTime: z.string().regex(/^\d{2}:\d{2}$/),
  toTime: z.string().regex(/^\d{2}:\d{2}$/),
  periodIndex: z.number().int().nonnegative().optional(),
  periodName: z.string().optional(),
});

export const ActiveScheduleResolutionReasonSchema = z.enum([
  'active_now',
  'next_upcoming',
  'latest_with_visits',
  'day_off',
  'error',
]);

export const PractitionerScheduleSnapshotSchema = z.object({
  practitionerId: z.string().min(1),
  windows: z.array(WorkingWindowSchema),
  activeBounds: z.object({
    schedStart: z.string().nullable(),
    schedEnd: z.string().nullable(),
    activeWindowIndex: z.number().int().nonnegative().optional(),
    resolutionReason: ActiveScheduleResolutionReasonSchema.optional(),
  }),
  configurationError: z.string().optional(),
});
export type PractitionerScheduleSnapshot = z.infer<typeof PractitionerScheduleSnapshotSchema>;

export const AppointmentTransitionTimestampsSchema = z.object({
  examinationStartTime: z.string().optional(),
  checkInTimestamp: z.string().optional(),
  examinationEndTime: z.string().optional(),
  clinicalStatus: z.enum(['Waiting', 'In Examination', 'Completed', 'Returned']).nullable().optional(),
});
export type AppointmentTransitionTimestamps = z.infer<typeof AppointmentTransitionTimestampsSchema>;

export const UpdateAppointmentStatusResultSchema = z.object({
  success: z.boolean(),
  error: z.string().optional(),
  updatedFields: AppointmentTransitionTimestampsSchema.optional(),
});
export type UpdateAppointmentStatusResult = z.infer<typeof UpdateAppointmentStatusResultSchema>;

export const InExamCardTelemetryContractSchema = z.object({
  originalSlotFormatted: z.string(),
  arrivalTimeFormatted: z.string(),
  examinationStartTimeFormatted: z.string().optional(),
  missingExamStartWarning: z.boolean(),
  consultationElapsedMinutes: z.number().int().nonnegative().optional(),
  consultationElapsedLabel: z.string().optional(),
});
export type InExamCardTelemetryContract = z.infer<typeof InExamCardTelemetryContractSchema>;

export const DoctorShiftStatusSchema = z.enum([
  'not_started',
  'waiting_for_first_exam',
  'in_examination',
  'ready_for_next',
  'break',
  'shift_ended',
]);

export const DoctorOperationalStatusSchema = z.enum([
  'in_consultation',
  'break',
  'delayed',
  'duty_ended',
]);

export function mapShiftStatusToOperationalStatusContract(
  shiftStatus: z.infer<typeof DoctorShiftStatusSchema>,
  isDelayed: boolean
): z.infer<typeof DoctorOperationalStatusSchema> {
  switch (shiftStatus) {
    case 'shift_ended':
      return 'duty_ended';
    case 'break':
      return 'break';
    case 'in_examination':
    case 'ready_for_next':
      return isDelayed ? 'delayed' : 'in_consultation';
    case 'waiting_for_first_exam':
      return isDelayed ? 'delayed' : 'in_consultation';
    case 'not_started':
    default:
      return isDelayed ? 'delayed' : 'in_consultation';
  }
}
