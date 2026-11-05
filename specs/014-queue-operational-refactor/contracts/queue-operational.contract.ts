import { z } from 'zod';

export const QueueWaitThresholdsContractSchema = z.object({
  normalMinutes: z.number().int().min(1).max(180).default(15),
  moderateMinutes: z.number().int().min(1).max(240).default(30),
});

export const QueueCardTimingContractSchema = z.object({
  scheduledTimeFormatted: z.string(),
  slot_after_delay: z.string().optional(),
  calculated_expected_actual_slot_time: z.string().optional(),
  delayMinutes: z.number().nonnegative(),
  projectedTimeFormatted: z.string(),
  isDelayed: z.boolean(),
  arrivalTimeFormatted: z.string(),
  elapsedWaitMinutes: z.number().nonnegative(),
  elapsedWaitLabel: z.string(),
  waitingSeverity: z.enum(['normal', 'moderate', 'long']),
  consultationElapsedMinutes: z.number().nonnegative().optional(),
  consultationElapsedLabel: z.string().optional(),
});

export const BookingAuditTrailContractSchema = z.object({
  appointmentId: z.string(),
  bookingCreationDateTime: z.string().optional(),
  scheduledDate: z.string(),
  scheduledTime: z.string(),
  queueSequence: z.number().int().optional(),
  checkInTimestamp: z.string().optional(),
  examinationStartTime: z.string().optional(),
  examinationEndTime: z.string().optional(),
  arrivalVarianceMinutes: z.number().int().optional(),
});
