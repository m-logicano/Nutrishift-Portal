import { z } from 'zod';

export const SlotConflictItemSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  serviceName: z.string(),
  status: z.string(),
  isConfirmed: z.boolean(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  startTime12h: z.string(),
  endTime12h: z.string(),
  durationMinutes: z.number().int().positive(),
});

export const AvailableSlotContractSchema = z.object({
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.number().int().positive(),
  isAvailable: z.boolean(),
  status: z.enum([
    'available',
    'partially_reserved',
    'disabled',
    'reserved',
    'pending',
    'held',
    'break',
    'delayed_start',
  ]),
  reservedMinutes: z.number().int().nonnegative(),
  reservedPercentage: z.number().min(0).max(100),
  conflicts: z.array(SlotConflictItemSchema),
  canAccommodate: z.boolean(),
  canAccommodateReason: z.string().optional(),
  isHeld: z.boolean(),
  holdExpiresAt: z.number().optional(),
  hasConfirmedConflict: z.boolean().optional(),
  periodIndex: z.number().optional(),
  periodName: z.string().optional(),
});

export type AvailableSlotContract = z.infer<typeof AvailableSlotContractSchema>;
