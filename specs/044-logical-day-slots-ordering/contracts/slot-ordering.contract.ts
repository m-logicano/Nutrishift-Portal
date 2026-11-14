import { z } from 'zod';

export const WorkingWindowSchema = z.object({
  fromTime: z.string().regex(/^\d{2}:\d{2}$/),
  toTime: z.string().regex(/^\d{2}:\d{2}$/),
  periodIndex: z.number().int().min(0).optional(),
  periodName: z.string().optional(),
});

export const AvailableSlotContractSchema = z.object({
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.number().int().positive(),
  isAvailable: z.boolean(),
  status: z.enum(['available', 'pending', 'reserved', 'partially_reserved', 'held']),
  periodIndex: z.number().int().min(0).optional(),
  periodName: z.string().optional(),
});

export const SlotTimeBandsContractSchema = z.object({
  nightSlots: z.array(AvailableSlotContractSchema),
  morningSlots: z.array(AvailableSlotContractSchema),
  eveningSlots: z.array(AvailableSlotContractSchema),
});
