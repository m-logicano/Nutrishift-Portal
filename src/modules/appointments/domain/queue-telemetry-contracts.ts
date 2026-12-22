/**
 * Canonical Runtime Queue Telemetry, Cockpit & TV Signage Zod Schemas and Types
 * Hosted under src/ to keep runtime code free of dependencies on specs/ artifacts.
 */

import { z } from 'zod';
import { BOOKING_MODES, PERIOD_ONLINE_ACCESS_MODES } from '@/config/appointments';

// ============================================================================
// 1. Doctor Operational Telemetry & Cockpit Contracts
// ============================================================================

export const DoctorOperationalStatusSchema = z.enum([
  'in_consultation',
  'break',
  'delayed',
  'duty_ended',
]);
export type DoctorOperationalStatus = z.infer<typeof DoctorOperationalStatusSchema>;

export const PatientFlowPreviewItemSchema = z.object({
  patientName: z.string().min(1),
  appointmentTimeFormatted: z.string().min(1),
  durationElapsedMinutes: z.number().int().nonnegative().optional(),
  isMissingEntryTime: z.boolean().optional(),
});
export type PatientFlowPreviewItem = z.infer<typeof PatientFlowPreviewItemSchema>;

export const DoctorDutyTelemetrySchema = z.object({
  practitionerId: z.string().min(1),
  practitionerName: z.string().min(1),
  specialityArabic: z.string().min(1),
  roomNumber: z.string().min(1),
  avatarUrl: z.string().url().optional(),
  status: DoctorOperationalStatusSchema,
  statusLabel: z.string().optional(),
  shiftStart: z.string().min(1),
  shiftEnd: z.string().min(1),
  actualClockIn: z.string().optional(),
  firstExamStartTime: z.string().optional().nullable(),
  doctorDelayMinutes: z.number().int().nonnegative().optional(),
  doctorDelayFormatted: z.string().optional(),
  elapsedShiftMinutes: z.number().int().nonnegative(),
  totalShiftMinutes: z.number().int().positive(),
  progressPercentage: z.number().min(0).max(100),
  totalBookedCount: z.number().int().nonnegative().optional(),
  completedVisitsCount: z.number().int().nonnegative(),
  waitingQueueCount: z.number().int().nonnegative(),
  remainingCount: z.number().int().nonnegative().optional(),
  punctualityPercentage: z.number().min(0).max(100),
  avgConsultationMinutes: z.number().nonnegative(),
  currentPatientInExam: PatientFlowPreviewItemSchema.optional().nullable(),
  nextPatient: PatientFlowPreviewItemSchema.optional().nullable(),
  afterNextPatient: PatientFlowPreviewItemSchema.optional().nullable(),
});
export type DoctorDutyTelemetry = z.infer<typeof DoctorDutyTelemetrySchema>;

export interface DoctorDutyTelemetryActions {
  onRequestBreak?: (practitionerId: string, durationMinutes: number) => Promise<void>;
  onCallNextPatient?: (practitionerId: string) => Promise<void>;
  onEndDuty?: (practitionerId: string) => Promise<void>;
}

export interface PractitionerOption {
  id: string;
  name: string;
  specialty?: string;
}

export interface DoctorDutyTelemetryCardProps {
  telemetry: DoctorDutyTelemetry;
  actions?: DoctorDutyTelemetryActions;
  className?: string;
  dateText?: string;
  practitioners?: PractitionerOption[];
  selectedPractitionerId?: string;
  onSelectPractitioner?: (id: string) => void;
  configurationError?: string;
}

// ============================================================================
// 2. Patient Waiting Room TV Signage Contracts
// ============================================================================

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

// ============================================================================
// 3. Multi-Window Schedule Snapshot & Status Transition Contracts (Feature 056)
// ============================================================================

export const WorkingWindowSchema = z.object({
  fromTime: z.string().regex(/^\d{2}:\d{2}$/),
  toTime: z.string().regex(/^\d{2}:\d{2}$/),
  periodIndex: z.number().int().nonnegative().optional(),
  periodName: z.string().optional(),
  bookingMode: z.enum(BOOKING_MODES).optional(),
  maxSequentialCapacity: z.number().int().positive().optional(),
  onlineAccess: z.enum(PERIOD_ONLINE_ACCESS_MODES).optional(),
  onlineFromTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  onlineToTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  onlineMaxCapacity: z.number().int().positive().optional(),
  /** Preserved parent shift bounds when clipped to an online sub-window */
  parentFromTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  parentToTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});
export type WorkingWindow = z.infer<typeof WorkingWindowSchema>;

export const ActiveScheduleResolutionReasonSchema = z.enum([
  'active_now',
  'next_upcoming',
  'latest_with_visits',
  'day_off',
  'error',
]);
export type ActiveScheduleResolutionReason = z.infer<typeof ActiveScheduleResolutionReasonSchema>;

export interface ScheduleBoundsEntry {
  schedStart: string | null;
  schedEnd: string | null;
  activeWindowIndex?: number;
  resolutionReason?: ActiveScheduleResolutionReason;
}

export const PractitionerScheduleSnapshotSchema = z.object({
  practitionerId: z.string().min(1),
  windows: z.array(WorkingWindowSchema),
  activeBounds: z.object({
    schedStart: z.string().nullable(),
    schedEnd: z.string().nullable(),
    activeWindowIndex: z.number().int().nonnegative().optional(),
    resolutionReason: ActiveScheduleResolutionReasonSchema.optional(),
  }),
  configurationError: z.string().optional(),
});
export type PractitionerScheduleSnapshot = z.infer<typeof PractitionerScheduleSnapshotSchema>;

export const ClinicalStatusSchema = z.enum([
  'Waiting',
  'In Examination',
  'Completed',
  'Returned',
]);
export type ClinicalStatus = z.infer<typeof ClinicalStatusSchema>;

export const AppointmentTransitionTimestampsSchema = z.object({
  examinationStartTime: z.string().optional(),
  checkInTimestamp: z.string().optional(),
  examinationEndTime: z.string().optional(),
  clinicalStatus: ClinicalStatusSchema.nullable().optional(),
});
export type AppointmentTransitionTimestamps = z.infer<typeof AppointmentTransitionTimestampsSchema>;

export const UpdateAppointmentStatusResultSchema = z.object({
  success: z.boolean(),
  error: z.string().optional(),
  updatedFields: AppointmentTransitionTimestampsSchema.optional(),
});
export type UpdateAppointmentStatusResult = z.infer<typeof UpdateAppointmentStatusResultSchema>;

export const DoctorShiftStatusSchema = z.enum([
  'not_started',
  'waiting_for_first_exam',
  'in_examination',
  'ready_for_next',
  'break',
  'shift_ended',
]);
export type DoctorShiftStatus = z.infer<typeof DoctorShiftStatusSchema>;

/**
 * Exhaustive domain mapping from fine-grained doctor shift state to UI cockpit operational status.
 */
export function mapShiftStatusToOperationalStatus(
  shiftStatus: DoctorShiftStatus,
  isDelayed: boolean
): DoctorOperationalStatus {
  switch (shiftStatus) {
    case 'shift_ended':
      return 'duty_ended';
    case 'break':
      return 'break';
    case 'in_examination':
    case 'ready_for_next':
    case 'waiting_for_first_exam':
    case 'not_started':
      return isDelayed ? 'delayed' : 'in_consultation';
  }
}
