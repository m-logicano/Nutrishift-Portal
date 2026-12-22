/**
 * Domain Types & Validation Schemas for Unified Roster Management
 * Location: src/modules/roster/domain/roster.types.ts
 */

import { z } from 'zod';
import { BOOKING_MODES, PERIOD_ONLINE_ACCESS_MODES } from '@/config/appointments';

// ==========================================
// 1. Unified Staff & Roster Profile
// ==========================================

export const RosterStaffRoleSchema = z.enum([
  'admin',
  'clinic_manager',
  'dietitian',
  'receptionist',
  'nurse',
  'accountant',
  'staff',
]);

export type RosterStaffRole = z.infer<typeof RosterStaffRoleSchema>;

export const RosterStaffSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  fullName: z.string().min(1),
  role: RosterStaffRoleSchema,
  department: z.string().optional(),
  practitionerId: z.string().nullable().optional(),
  holidayListId: z.string().nullable().optional(),
  defaultShiftId: z.string().nullable().optional(),
  active: z.boolean().default(true),
});

export type RosterStaff = z.infer<typeof RosterStaffSchema>;

// ==========================================
// 2. Doctor Break Intervals
// ==========================================

export const DoctorBreakSchema = z.object({
  id: z.string(),
  practitionerId: z.string().min(1),
  breakFrom: z.string().regex(/^\d{2}:\d{2}$/, 'Must be format HH:mm'),
  breakTo: z.string().regex(/^\d{2}:\d{2}$/, 'Must be format HH:mm'),
  everyDay: z.boolean().default(false),
  weeklyDays: z.array(z.number().int().min(0).max(6)).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD').nullable().optional(),
  reason: z.string().min(1).default('استراحة'),
  createdAt: z.string().optional(),
});

export type DoctorBreak = z.infer<typeof DoctorBreakSchema>;

export const SaveDoctorBreakInputSchema = DoctorBreakSchema.omit({ id: true }).extend({
  id: z.string().optional(),
});

export type SaveDoctorBreakInput = z.infer<typeof SaveDoctorBreakInputSchema>;

// ==========================================
// 3. Holiday Lists & Items
// ==========================================

export const WeeklyOffPatternSchema = z.enum([
  'Friday',
  'Saturday',
  'Sunday',
  'Friday_and_Saturday',
  'None',
]);

export type WeeklyOffPattern = z.infer<typeof WeeklyOffPatternSchema>;

export const HolidayItemSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(1),
  isOfficialNationalHoliday: z.boolean().default(true),
});

export type HolidayItem = z.infer<typeof HolidayItemSchema>;

export const HolidayListDocSchema = z.object({
  id: z.string(),
  name: z.string(),
  fromDate: z.string(),
  toDate: z.string(),
  weeklyOff: WeeklyOffPatternSchema.default('Friday'),
  holidays: z.array(HolidayItemSchema).default([]),
  totalHolidays: z.number().int().min(0).default(0),
});

export type HolidayListDoc = z.infer<typeof HolidayListDocSchema>;

export const BulkApplyHolidaysInputSchema = z.object({
  holidayListId: z.string().min(1),
  targetType: z.enum(['all', 'role', 'department', 'specific_staff']),
  targetValue: z.string().optional(),
  employeeIds: z.array(z.string()).optional(),
});

export type BulkApplyHolidaysInput = z.infer<typeof BulkApplyHolidaysInputSchema>;

// ==========================================
// 4. Leave Types & Leave Applications
// ==========================================

export const LeaveCategorySchema = z.enum([
  'annual',
  'sick',
  'casual',
  'unpaid',
  'maternity',
  'exam',
]);

export type LeaveCategory = z.infer<typeof LeaveCategorySchema>;

export const LeaveTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: LeaveCategorySchema,
  maxDaysPerYear: z.number().int().min(0),
  allowHalfDay: z.boolean().default(true),
});

export type LeaveType = z.infer<typeof LeaveTypeSchema>;

export const LeaveStatusSchema = z.enum([
  'draft',
  'pending',
  'approved',
  'rejected',
  'cancelled',
]);

export type LeaveStatus = z.infer<typeof LeaveStatusSchema>;

export const LeaveApplicationSchema = z.object({
  id: z.string(),
  employeeId: z.string().min(1),
  employeeName: z.string(),
  practitionerId: z.string().nullable().optional(),
  leaveTypeId: z.string(),
  leaveTypeName: z.string(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalDays: z.number().min(0.5),
  isHalfDay: z.boolean().default(false),
  halfDayDate: z.string().nullable().optional(),
  halfDayPeriod: z.enum(['morning', 'evening']).nullable().optional(),
  reason: z.string().min(1),
  status: LeaveStatusSchema.default('pending'),
  approvedBy: z.string().optional(),
  reviewedAt: z.string().optional(),
  collisionCount: z.number().int().min(0).default(0),
  createdAt: z.string(),
});

export type LeaveApplication = z.infer<typeof LeaveApplicationSchema>;

export const SubmitLeaveRequestInputSchema = z.object({
  employeeId: z.string().min(1),
  leaveTypeId: z.string().min(1),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isHalfDay: z.boolean().default(false),
  halfDayDate: z.string().optional(),
  halfDayPeriod: z.enum(['morning', 'evening']).optional(),
  reason: z.string().min(3, 'يرجى كتابة سبب الإجازة'),
});

export type SubmitLeaveRequestInput = z.infer<typeof SubmitLeaveRequestInputSchema>;

// ==========================================
// 5. Delay & Early Exit Permissions (إذن تأخير)
// ==========================================

export const DelayPermissionTypeSchema = z.enum(['late_entry', 'early_exit']);
export type DelayPermissionType = z.infer<typeof DelayPermissionTypeSchema>;

export const DelayPermissionStatusSchema = z.enum(['pending', 'approved', 'rejected']);
export type DelayPermissionStatus = z.infer<typeof DelayPermissionStatusSchema>;

export const DelayPermissionSchema = z.object({
  id: z.string(),
  employeeId: z.string().min(1),
  employeeName: z.string(),
  practitionerId: z.string().nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: DelayPermissionTypeSchema,
  expectedTime: z.string().regex(/^\d{2}:\d{2}$/),
  delayMinutes: z.number().int().min(1),
  reason: z.string().min(3),
  status: DelayPermissionStatusSchema.default('pending'),
  approvedBy: z.string().optional(),
  reviewedAt: z.string().optional(),
  createdAt: z.string(),
});

export type DelayPermission = z.infer<typeof DelayPermissionSchema>;

export const RequestDelayPermissionInputSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: DelayPermissionTypeSchema,
  expectedTime: z.string().regex(/^\d{2}:\d{2}$/),
  reason: z.string().min(3, 'يرجى كتابة سبب الإذن'),
});

export type RequestDelayPermissionInput = z.infer<typeof RequestDelayPermissionInputSchema>;

// ==========================================
// 6. Administrative Staff Continuous Shifts
// ==========================================

export const StaffShiftSchema = z.object({
  id: z.string(),
  shiftName: z.string().min(1),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  lateGraceMinutes: z.number().int().default(15),
  earlyExitGraceMinutes: z.number().int().default(15),
  holidayListId: z.string().optional(),
  active: z.boolean().default(true),
});

export type StaffShift = z.infer<typeof StaffShiftSchema>;

// ==========================================
// 7. Staff & Doctor Working Schedules (جداول دوام العمل)
// ==========================================

export const InPeriodBreakSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).substring(2, 9)),
  fromTime: z.string().regex(/^\d{2}:\d{2}$/, 'Must be format HH:mm'),
  toTime: z.string().regex(/^\d{2}:\d{2}$/, 'Must be format HH:mm'),
  reason: z.string().min(1).default('استراحة'),
});

export type InPeriodBreak = z.infer<typeof InPeriodBreakSchema>;

export const WorkingPeriodSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).substring(2, 9)),
  periodName: z.string().optional(),
  fromTime: z.string().regex(/^\d{2}:\d{2}$/, 'Must be format HH:mm'),
  toTime: z.string().regex(/^\d{2}:\d{2}$/, 'Must be format HH:mm'),
  slotDurationMinutes: z.number().int().optional().default(30),
  breaks: z.array(InPeriodBreakSchema).optional().default([]),
  bookingMode: z.enum(BOOKING_MODES).optional(),
  maxSequentialCapacity: z.number().int().min(1).max(200).optional(),
  onlineAccess: z.enum(PERIOD_ONLINE_ACCESS_MODES).optional(),
  onlineFromTime: z.string().regex(/^\d{2}:\d{2}$/, 'Must be format HH:mm').optional(),
  onlineToTime: z.string().regex(/^\d{2}:\d{2}$/, 'Must be format HH:mm').optional(),
  onlineMaxCapacity: z.number().int().min(1).max(200).optional(),
});

export type WorkingPeriod = z.infer<typeof WorkingPeriodSchema>;

export const DayWorkingConfigSchema = z.object({
  dayOfWeek: z.string(), // 'Sunday' | 'Monday' | etc.
  dayNumber: z.number().int().min(0).max(6),
  isWorkingDay: z.boolean(),
  fromTime: z.string().regex(/^\d{2}:\d{2}$/).optional().default('09:00'),
  toTime: z.string().regex(/^\d{2}:\d{2}$/).optional().default('17:00'),
  slotDurationMinutes: z.number().int().optional().default(30),
  periods: z.array(WorkingPeriodSchema).optional().default([]),
});

export type DayWorkingConfig = z.infer<typeof DayWorkingConfigSchema>;

export const StaffWeeklyScheduleSchema = z.object({
  userId: z.string(),
  employeeId: z.string(),
  practitionerId: z.string().nullable().optional(),
  days: z.array(DayWorkingConfigSchema),
  defaultShiftId: z.string().nullable().optional(),
  holidayListId: z.string().nullable().optional(),
  updatedAt: z.string(),
});

export type StaffWeeklySchedule = z.infer<typeof StaffWeeklyScheduleSchema>;

export const SaveStaffScheduleInputSchema = z.object({
  userId: z.string().min(1),
  employeeId: z.string().min(1),
  practitionerId: z.string().nullable().optional(),
  days: z.array(DayWorkingConfigSchema),
  defaultShiftId: z.string().nullable().optional(),
  holidayListId: z.string().nullable().optional(),
});

export type SaveStaffScheduleInput = z.infer<typeof SaveStaffScheduleInputSchema>;

export const RosterDayStatusTypeSchema = z.enum([
  'on_duty',
  'on_break',
  'delayed_start',
  'on_leave',
  'holiday',
  'off_duty',
]);

export type RosterDayStatusType = z.infer<typeof RosterDayStatusTypeSchema>;

export const RosterDayScheduleSummarySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  staffId: z.string(),
  staffName: stringOrFallback(''),
  role: z.string(),
  isWorkingDay: z.boolean(),
  workingWindow: z.object({ fromTime: z.string(), toTime: z.string() }).optional(),
  periods: z.array(WorkingPeriodSchema).optional().default([]),
  isHoliday: z.boolean(),
  holidayName: z.string().optional(),
  isOnLeave: z.boolean(),
  leaveType: z.string().optional(),
  hasApprovedDelay: z.boolean(),
  approvedArrivalTime: z.string().optional(),
  breaks: z.array(
    z.object({
      id: z.string().optional(),
      breakFrom: z.string(),
      breakTo: z.string(),
      reason: z.string(),
    })
  ).default([]),
  status: RosterDayStatusTypeSchema,
});

function stringOrFallback(fallback: string) {
  return z.string().optional().default(fallback);
}

export type RosterDayScheduleSummary = z.infer<typeof RosterDayScheduleSummarySchema>;

