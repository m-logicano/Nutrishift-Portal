/**
 * Schedule Sync & Availability Contracts
 * Feature 037: Staff & Doctor Schedule Synchronization
 * Location: specs/037-staff-schedule-appointment-sync/contracts/schedule-sync.contract.ts
 */

import type {
  StaffWeeklySchedule,
  DayWorkingConfig,
} from '@/modules/roster/domain/roster.types';
import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';

export interface IScheduleRepo {
  /**
   * Resolves working windows for a practitioner on a specific date.
   * Priority: Redis portal schedule -> ERPNext Practitioner Schedule fallback.
   */
  getPractitionerDaySchedule(
    practitioner: { name: string; practitioner_schedules?: Array<{ schedule: string }> },
    isoDate: string
  ): Promise<WorkingWindow[]>;

  /**
   * Resolves overall shift start and end bounds for queue telemetry and duty cards.
   */
  getPractitionerScheduleBoundsById(
    practitionerId: string,
    isoDate: string
  ): Promise<{ schedStart: string | null; schedEnd: string | null }>;
}

export interface IRosterScheduleSync {
  /**
   * Saves a weekly staff schedule to Redis with dual indexing (userId and practitionerId).
   */
  saveStaffSchedule(schedule: StaffWeeklySchedule): Promise<void>;

  /**
   * Retrieves all staff weekly schedules in a single batch operation.
   */
  getAllStaffSchedules(userIds: string[]): Promise<Record<string, StaffWeeklySchedule>>;

  /**
   * Synchronizes doctor working periods to ERPNext Healthcare Practitioner Schedule.
   */
  syncPractitionerSchedule(
    practitionerId: string,
    days: DayWorkingConfig[]
  ): Promise<{ scheduleName: string; timeSlotsCount: number }>;
}

export interface IPractitionerStaffResolver {
  /**
   * Resolves ERPNext Healthcare Practitioner ID from a staff member's email or userId.
   */
  resolvePractitionerIdFromStaff(userIdOrEmail: string): string | null;

  /**
   * Resolves staff user email from a practitioner ID or slug.
   */
  resolveStaffEmailFromPractitioner(practitionerId: string): string | null;
}
