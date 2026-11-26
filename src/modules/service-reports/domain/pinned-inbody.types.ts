import { z } from 'zod';

export const PinnedInBodySnapshotSchema = z.object({
  assessmentId: z.string().uuid(),
  assessedAt: z.string(),
  weightKg: z.number().finite().positive(),
  smmKg: z.number().finite().nullable(),
  pbf: z.number().finite().nullable(),
  bmi: z.number().finite().nullable(),
  visceralFatLevel: z.number().int().nullable(),
  bmrKcal: z.number().int().nullable(),
  deviceModel: z.string().min(1),
  pinnedAt: z.string(),
  pinnedBy: z.string().min(1),
});

export type PinnedInBodySnapshot = z.infer<typeof PinnedInBodySnapshotSchema>;
