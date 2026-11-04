/**
 * Contract: Queue Delay & Adaptive Predicted Examination Time
 *
 * Defines the contract boundaries between queue domain calculations,
 * dynamic clinic settings, and presentation components.
 * Strictly adheres to Rule §1 (Fail Loud), Rule §2 (No Hardcoded Values),
 * and Rule §5 (SOLID Principles).
 */

import { z } from 'zod';
import type { DelayStatus, WaitingSeverity, QueueCardTimingData } from '@/modules/appointments/domain/queue-card-timing';

export type { DelayStatus, WaitingSeverity, QueueCardTimingData };

export interface QueueTimingSettings {
  defaultSlotDurationMinutes: number;
  bufferMinutes: number;
  pacingLookbackCount: number;
}

export const CompletedVisitSchema = z.object({
  id: z.string(),
  scheduledDurationMinutes: z.number().int().positive(),
  actualDurationMinutes: z.number().int().positive(),
  completedAt: z.string().optional(),
});

export type CompletedVisit = z.infer<typeof CompletedVisitSchema>;

export interface ActiveExaminationContext {
  appointmentId: string;
  startedAtMinutes: number;
  scheduledDurationMinutes: number;
  elapsedMinutes: number;
  expectedFinishMinutes: number;
}

export interface ChainedQueueComputationInput {
  waitingAppointments: Array<{
    id: string;
    appointmentTime: string; // 'HH:mm'
    checkInTimestamp?: string | null;
    status: string;
    duration?: number | null;
  }>;
  completedVisitsToday: CompletedVisit[];
  activeExam: ActiveExaminationContext | null;
  nowMinutes: number;
  settings: QueueTimingSettings;
  waitThresholds: {
    normalWaitMinutes: number;
    moderateWaitMinutes: number;
  };
}

export interface IQueueDelayEngine {
  /**
   * Computes the adaptive pacing multiplier for a practitioner
   * based on completed visits today and dynamic settings.
   */
  calculatePacingMultiplier(
    completedVisits: CompletedVisit[],
    settings: QueueTimingSettings
  ): number;

  /**
   * Evaluates the full chained queue telemetry for all waiting patients,
   * producing exact updated slots, delay variance, and 4th-rank confidence flags.
   */
  computeChainedQueueTimings(
    input: ChainedQueueComputationInput
  ): Map<string, QueueCardTimingData>;
}
