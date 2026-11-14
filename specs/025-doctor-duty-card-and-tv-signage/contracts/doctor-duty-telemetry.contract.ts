/**
 * Contract: Doctor Duty Telemetry & Attendance Card (Design B)
 * Path: specs/025-doctor-duty-card-and-tv-signage/contracts/doctor-duty-telemetry.contract.ts
 */

import { z } from 'zod';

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
}
