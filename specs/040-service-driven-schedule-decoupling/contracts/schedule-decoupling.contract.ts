/**
 * Feature 040: Service-Driven Schedule Decoupling Contract
 * Defines the clean boundary types for Roster Shifts and Service Duration Resolution.
 */
import { z } from 'zod';

export const BreakIntervalSchema = z.object({
  id: z.string(),
  fromTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  toTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  reason: z.string(),
});
export type BreakInterval = z.infer<typeof BreakIntervalSchema>;

/**
 * Pure Working Period: Defines duty hours and breaks only.
 * No duration dropdown or fixed consultation step.
 */
export const CleanWorkingPeriodSchema = z.object({
  id: z.string(),
  periodName: z.string().optional(),
  fromTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  toTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  breaks: z.array(BreakIntervalSchema).default([]),
  slotDurationMinutes: z.number().int().optional().default(30),
});
export type CleanWorkingPeriod = z.infer<typeof CleanWorkingPeriodSchema>;

/**
 * Day Working Configuration: Defines day-of-week attendance bounds and multi-period shifts.
 */
export const CleanDayWorkingConfigSchema = z.object({
  dayOfWeek: z.string(),
  dayNumber: z.number().int().min(0).max(6),
  isWorkingDay: z.boolean(),
  fromTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  toTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  slotDurationMinutes: z.number().int().optional().default(30),
  periods: z.array(CleanWorkingPeriodSchema).default([]),
});
export type CleanDayWorkingConfig = z.infer<typeof CleanDayWorkingConfigSchema>;

/**
 * Service Duration Resolution Contract:
 * Explains how slot duration is derived completely external to the Roster.
 */
export interface ServiceDurationResolutionInput {
  practitionerId: string;
  catalogItemId?: string;
  requestedDurationMinutes?: number;
}

export interface ServiceDurationResolutionOutput {
  effectiveDurationMinutes: number;
  source: 'doctor_override' | 'service_catalog' | 'system_default';
  bufferMinutes: number;
}
