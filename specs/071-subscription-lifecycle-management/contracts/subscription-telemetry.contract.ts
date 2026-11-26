import { z } from 'zod';

export const SubscriptionTelemetrySchema = z.object({
  tier: z.enum(['starter', 'vip', 'intensive', 'elite', 'free']),
  tierNameAr: z.string(),
  tierNameEn: z.string(),
  status: z.enum([
    'active',
    'expiring_soon',
    'expired',
    'pending_review',
    'past_due',
    'trialing',
    'free',
  ]),
  statusLabelAr: z.string(),
  startDate: z.string().nullable(),
  expiresAt: z.string().nullable(),
  daysRemaining: z.number().int(),
  isExpiringSoon: z.boolean(),
  dailyAiTokensTotal: z.number(),
  dailyAiTokensUsed: z.number(),
  monthlyConsultationsTotal: z.number(),
  monthlyConsultationsUsed: z.number(),
  whatsappSlaHours: z.number(),
});

export type SubscriptionTelemetry = z.infer<typeof SubscriptionTelemetrySchema>;

export const GetPatientSubscriptionTelemetryActionSchema = z.object({
  patientId: z.string().min(1),
});

export const SubscriptionTelemetryResponseSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    telemetry: SubscriptionTelemetrySchema,
  }),
  z.object({
    success: z.literal(false),
    error: z.string(),
  }),
]);

export type SubscriptionTelemetryResponse = z.infer<typeof SubscriptionTelemetryResponseSchema>;
