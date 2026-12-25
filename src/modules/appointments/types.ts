import { z } from 'zod';
import { PatientPrimaryGoalSchema } from '@/config/clinical-profile';
import { BOOKING_MODES } from '@/config/appointments';
import { DispatchStatusSchema } from '@/modules/assessments/domain/assessment.types';

export const AppointmentStatusSchema = z.enum([
  'Open',
  'Scheduled',
  'Checked In',
  'Closed',
  'Cancelled',
  'No-Show',
  'Rescheduled',
]);
export type AppointmentStatus = z.infer<typeof AppointmentStatusSchema>;

export const EncounterStatusSchema = z.enum(['Open', 'Closed']);
export type EncounterStatus = z.infer<typeof EncounterStatusSchema>;

export const SlotConflictItemSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  serviceName: z.string(),
  status: z.string(),
  isConfirmed: z.boolean().default(false),
  startTime: z.string(),
  endTime: z.string(),
  startTime12h: z.string(),
  endTime12h: z.string(),
  durationMinutes: z.number(),
});
export type SlotConflictItem = z.infer<typeof SlotConflictItemSchema>;

export const SlotStatusSchema = z.enum([
  'available',
  'partially_reserved',
  'reserved',
  'pending',
  'held',
  'disabled',
  'break',
  'delayed_start',
]);
export type SlotStatus = z.infer<typeof SlotStatusSchema>;

export const SlotSchema = z.object({
  startTime: z.string(), // ISO string or time string
  endTime: z.string(),   // ISO string or time string
  practitionerId: z.string(),
  isAvailable: z.boolean(),
  status: SlotStatusSchema.optional().default('available'),
  reservedMinutes: z.number().optional().default(0),
  reservedPercentage: z.number().optional().default(0),
  conflicts: z.array(SlotConflictItemSchema).optional().default([]),
  canAccommodate: z.boolean().optional().default(true),
  canAccommodateReason: z.string().optional(),
  isHeld: z.boolean().optional().default(false),
  holdExpiresAt: z.number().optional(), // epoch ms if currently leased
  hasConfirmedConflict: z.boolean().optional(),
  periodIndex: z.number().int().min(0).optional(),
  periodName: z.string().optional(),
  bookingMode: z.enum(BOOKING_MODES).optional(),
  sequentialTurnNumber: z.number().int().positive().optional(),
  bookedCount: z.number().int().nonnegative().optional(),
  maxCapacity: z.number().int().positive().optional(),
  remainingCapacity: z.number().int().nonnegative().optional(),
  periodFromTime: z.string().optional(),
  periodToTime: z.string().optional(),
  onlineQuotaRemaining: z.number().int().nonnegative().optional(),
  onlineMaxCapacity: z.number().int().positive().optional(),
});
export type Slot = z.infer<typeof SlotSchema>;

export const AppointmentSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  practitionerId: z.string(),
  practitionerName: z.string(),
  itemId: z.string(),
  serviceName: z.string(),
  appointmentDate: z.string(),
  appointmentTime: z.string(),
  durationMinutes: z.number().int().positive(),
  status: AppointmentStatusSchema,
  queueToken: z.number().int().optional(),
  bookingMode: z.enum(BOOKING_MODES).optional(),
  sequentialTurnNumber: z.number().int().positive().optional(),
  googleMeetLink: z.string().optional(),
  notes: z.string().optional(),
  assessmentUrl: z.string().optional(),
  assessmentDispatchStatus: DispatchStatusSchema.optional(),
});
export type Appointment = z.infer<typeof AppointmentSchema>;

export const EncounterSchema = z.object({
  id: z.string(),
  appointmentId: z.string().optional(),
  patientId: z.string(),
  practitionerName: z.string(),
  encounterDate: z.string(),
  encounterTime: z.string(),
  status: EncounterStatusSchema,
  clinicalNotes: z.string().optional(),
  googleMeetLink: z.string().optional(),
});
export type Encounter = z.infer<typeof EncounterSchema>;

export const BookingInputSchema = z
  .object({
    practitionerId: z.string().min(1),
    itemId: z.string().min(1).optional(),
    services: z
      .array(
        z.object({
          service_id: z.string().min(1),
          quantity: z.number().int().positive().default(1),
          is_primary: z.boolean().default(false),
        })
      )
      .min(1)
      .optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD
    startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/), // HH:mm or HH:mm:ss
    periodIndex: z.number().int().nonnegative().optional(),
    currency: z.enum(['EGP', 'USD']).default('EGP'),
    packageSubscriptionId: z.string().optional(),
    notes: z.string().max(500).optional(),
    primaryGoal: PatientPrimaryGoalSchema.optional(),
  })
  .refine(
    (data) => (data.services && data.services.length > 0) || Boolean(data.itemId),
    {
      message: 'Either services or itemId must be provided',
    }
  );
export type BookingInput = z.infer<typeof BookingInputSchema>;
