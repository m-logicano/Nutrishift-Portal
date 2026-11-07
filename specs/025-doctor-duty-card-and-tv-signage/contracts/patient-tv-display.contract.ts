/**
 * Contract: Patient Waiting Room TV Display View
 * Path: specs/025-doctor-duty-card-and-tv-signage/contracts/patient-tv-display.contract.ts
 */

import { z } from 'zod';
import { DoctorDutyTelemetrySchema } from './doctor-duty-telemetry.contract';

export const ActiveCallingTicketSchema = z.object({
  ticketNumber: z.string().min(1),
  patientName: z.string().min(1),
  patientFileNumber: z.string().min(1),
  callTimestamp: z.string(),
  elapsedConsultationMinutes: z.number().int().nonnegative(),
  targetDoorArabic: z.string().min(1),
});
export type ActiveCallingTicket = z.infer<typeof ActiveCallingTicketSchema>;

export const UpcomingQueueTicketSchema = z.object({
  ticketNumber: z.string().min(1),
  patientName: z.string().min(1),
  scheduledTime: z.string(),
  estimatedWaitMinutes: z.number().int().nonnegative(),
  status: z.enum(['waiting_in_lounge', 'vital_signs_ready', 'arrived', 'calling']),
});
export type UpcomingQueueTicket = z.infer<typeof UpcomingQueueTicketSchema>;

export const PublicQueueAnnouncementCategorySchema = z.enum([
  'general',
  'medical',
  'guideline',
  'schedule',
  'urgent',
]);
export type PublicQueueAnnouncementCategory = z.infer<typeof PublicQueueAnnouncementCategorySchema>;

export const PublicQueueAnnouncementItemSchema = z.object({
  id: z.string(),
  text: z.string(),
  category: PublicQueueAnnouncementCategorySchema.default('general'),
  active: z.boolean().default(true),
  priority: z.number().default(1),
});
export type PublicQueueAnnouncementItem = z.infer<typeof PublicQueueAnnouncementItemSchema>;

export const PatientTvDisplayStateSchema = z.object({
  clinicId: z.string().min(1),
  clinicNameArabic: z.string().min(1),
  roomBadge: z.string().min(1),
  doctor: DoctorDutyTelemetrySchema,
  nowServing: ActiveCallingTicketSchema.nullable(),
  nextInLine: UpcomingQueueTicketSchema.nullable(),
  upcomingStream: z.array(UpcomingQueueTicketSchema),
  lastUpdatedTimestamp: z.string(),
  marqueeAnnouncements: z.array(z.string()),
  marqueeTitle: z.string().optional(),
  publicViewNotes: z.array(z.string()).optional(),
  structuredAnnouncements: z.array(PublicQueueAnnouncementItemSchema).optional(),
  mobileTrackingUrl: z.string().url().optional(),
});
export type PatientTvDisplayState = z.infer<typeof PatientTvDisplayStateSchema>;

export interface PatientTvDisplayViewProps {
  initialState: PatientTvDisplayState;
  pollingIntervalMs?: number;
  enableAudioChime?: boolean;
}
