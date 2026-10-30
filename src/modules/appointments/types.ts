import { z } from 'zod';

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

export const SlotSchema = z.object({
  startTime: z.string(), // ISO string
  endTime: z.string(),   // ISO string
  practitionerId: z.string(),
  isAvailable: z.boolean(),
  holdExpiresAt: z.number().optional(), // epoch ms if currently leased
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
  googleMeetLink: z.string().optional(),
  notes: z.string().optional(),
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

export const BookingInputSchema = z.object({
  practitionerId: z.string().min(1),
  itemId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/), // HH:mm or HH:mm:ss
  currency: z.enum(['EGP', 'USD']).default('EGP'),
  notes: z.string().max(500).optional(),
});
export type BookingInput = z.infer<typeof BookingInputSchema>;
