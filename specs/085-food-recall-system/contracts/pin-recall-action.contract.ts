/**
 * Action Contract: Pin/Unpin Food Recall Snapshot
 * Feature: 085-food-recall-system
 */

import { z } from 'zod';
import type { PinnedFoodRecallSnapshot } from '@/modules/assessments/domain/food-recall.types';

export const PinPatientFoodRecallInputSchema = z.object({
  patientId: z.string().min(1),
  assessmentId: z.string().uuid(),
  expectedVersion: z.number().int().positive().optional(),
});
export type PinPatientFoodRecallInput = z.infer<typeof PinPatientFoodRecallInputSchema>;

export const UnpinPatientFoodRecallInputSchema = z.object({
  patientId: z.string().min(1),
});
export type UnpinPatientFoodRecallInput = z.infer<typeof UnpinPatientFoodRecallInputSchema>;

export interface PinPatientFoodRecallResult {
  readonly success: boolean;
  readonly patientId: string;
  readonly pinnedSnapshot: PinnedFoodRecallSnapshot | null;
  readonly messageAr: string;
  readonly messageEn: string;
}
