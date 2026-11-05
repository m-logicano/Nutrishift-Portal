/**
 * Queue Card Timing Interface Contract
 * 
 * Defines the contract for computing real-time queue timing telemetry,
 * schedule delays, and projected updated slots for the Live Queue Board.
 */

import { z } from 'zod';

export const DelayStatusEnum = z.enum(['on_time', 'minor_delay', 'major_delay']);
export const WaitingSeverityEnum = z.enum(['normal', 'moderate', 'long']);

export const QueueCardTimingSchema = z.object({
  originalSlot: z.string().regex(/^\d{2}:\d{2}$/, 'Must be HH:mm'),
  originalSlotFormatted: z.string().min(1),
  delayMinutes: z.number().int().nonnegative(),
  delayStatus: DelayStatusEnum,
  delayLabel: z.string().min(1),
  updatedSlot: z.string().regex(/^\d{2}:\d{2}$/, 'Must be HH:mm'),
  updatedSlotFormatted: z.string().min(1),
  elapsedWaitMinutes: z.number().int().nonnegative(),
  waitingSeverity: WaitingSeverityEnum,
  elapsedWaitLabel: z.string().min(1),
  estimatedRemainingWaitMinutes: z.number().int().nonnegative(),
  estimatedRemainingLabel: z.string().min(1),
  consultationElapsedMinutes: z.number().int().nonnegative().optional(),
});

export type QueueCardTiming = z.infer<typeof QueueCardTimingSchema>;

export interface QueueTimingComputationInput {
  appointment: {
    id: string;
    appointmentTime: string;
    checkInTimestamp?: string | null;
    status: string;
    duration?: number | null;
  };
  rank: number;
  nowMinutes: number;
  defaultDurationMinutes: number;
  inExamExpectedFinishMinutes: number | null;
  previousProjectedFinishMinutes: number | null;
}

export type QueueCardTimingCalculator = (
  input: QueueTimingComputationInput
) => QueueCardTiming;
