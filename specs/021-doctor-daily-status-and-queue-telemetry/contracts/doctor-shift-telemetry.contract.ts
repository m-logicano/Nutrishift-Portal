import { z } from 'zod';

export const DoctorPatientFlowItemSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string().optional(),
  appointmentTime: z.string(),
  appointmentTimeFormatted: z.string(),
  slotAfterDelayFormatted: z.string().optional(),
  expectedSlotFormatted: z.string().optional(),
  entryTimeFormatted: z.string().optional(),
  durationElapsedMinutes: z.number().int().nonnegative().optional(),
});

export const DoctorShiftTelemetrySchema = z.object({
  practitionerId: z.string(),
  practitionerName: z.string(),

  // Schedule
  schedStart: z.string().nullable(),
  schedStartFormatted: z.string().nullable(),
  schedEnd: z.string().nullable(),
  schedEndFormatted: z.string().nullable(),

  // Timing
  doctorArrivalTime: z.string().nullable(),
  doctorArrivalTimeFormatted: z.string().nullable(),
  firstExamStartTime: z.string().nullable(),
  firstExamStartTimeFormatted: z.string().nullable(),
  firstExamStarted: z.boolean(),

  // Delay
  doctorDelayMinutes: z.number().int().nonnegative(),
  doctorDelayFormatted: z.string(),
  isDelayed: z.boolean(),

  // Velocity
  averageVisitDurationMinutes: z.number().nonnegative(),
  completedVisitsCount: z.number().int().nonnegative(),

  // State
  status: z.enum([
    'not_started',
    'waiting_for_first_exam',
    'in_examination',
    'ready_for_next',
    'break',
    'shift_ended',
  ]),
  statusLabel: z.string(),

  // Flow
  currentPatientInExam: DoctorPatientFlowItemSchema.nullable(),
  nextPatient: DoctorPatientFlowItemSchema.nullable(),
  afterNextPatient: DoctorPatientFlowItemSchema.nullable(),

  // Counts
  totalBooked: z.number().int().nonnegative(),
  confirmedCount: z.number().int().nonnegative(),
  waitingCount: z.number().int().nonnegative(),
  inClinicCount: z.number().int().nonnegative(),
  completedCount: z.number().int().nonnegative(),
  noShowCount: z.number().int().nonnegative(),
});

export type DoctorShiftTelemetryContract = z.infer<typeof DoctorShiftTelemetrySchema>;
