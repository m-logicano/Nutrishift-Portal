/**
 * contracts/dynamic-settings.contract.ts
 *
 * Typed schemas for appointments configuration, queue settings, and action results.
 */

import { z } from 'zod';

export const AppointmentsConfigSchema = z.object({
  pagination: z.object({
    defaultDeskPageSize: z.number().int().positive(),
    defaultBatchPageSize: z.number().int().positive(),
    maxPageSize: z.number().int().positive(),
  }),
  cache: z.object({
    deskRevalidateSeconds: z.number().int().nonnegative(),
    tag: z.string().min(1),
  }),
  defaults: z.object({
    durationMinutes: z.number().int().positive(),
    currency: z.string().min(1),
    appointmentType: z.string().min(1),
    initialStatus: z.string().min(1),
  }),
  fallbacks: z.object({
    practitionerNameAr: z.string().min(1),
    patientSalutationAr: z.string().min(1),
  }),
});

export type AppointmentsConfig = z.infer<typeof AppointmentsConfigSchema>;

export const QueueConfigSchema = z.object({
  redisTtl: z.object({
    slotHoldSeconds: z.number().int().positive(),
    queueStateSeconds: z.number().int().positive(),
    doctorDelaySeconds: z.number().int().positive(),
    alertDedupSeconds: z.number().int().positive(),
  }),
  sorting: z.object({
    unrankedTieBreakerIndex: z.number().int().positive(),
  }),
  keyPrefixes: z.object({
    slotHold: z.string().min(1),
    bookingSeq: z.string().min(1),
    queueState: z.string().min(1),
    doctorDelay: z.string().min(1),
    alertDedup: z.string().min(1),
  }),
});

export type QueueConfig = z.infer<typeof QueueConfigSchema>;

export const GetAppointmentsListResultSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    appointments: z.array(z.any()),
  }),
  z.object({
    success: z.literal(false),
    error: z.string().min(1),
  }),
]);

export type GetAppointmentsListResult = z.infer<typeof GetAppointmentsListResultSchema>;
