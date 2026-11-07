/**
 * Contract: Leave Application & Collision Triage Service
 * Defines the public boundary for leave balance inspection, request submission, and collision alerts.
 */

import { z } from 'zod';

export const LeaveTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(['annual', 'sick', 'casual', 'unpaid', 'maternity', 'exam']),
  maxDaysPerYear: z.number().int().min(0),
  allowHalfDay: z.boolean().default(true),
});

export const SubmitLeaveRequestInputSchema = z.object({
  employeeId: z.string().min(1),
  leaveTypeId: z.string().min(1),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isHalfDay: z.boolean().default(false),
  halfDayDate: z.string().optional(),
  halfDayPeriod: z.enum(['morning', 'evening']).optional(),
  reason: z.string().min(3, 'يرجى توضيح سبب الإجازة'),
});

export const LeaveCollisionCheckResultSchema = z.object({
  hasCollisions: z.boolean(),
  collisionCount: z.number().int().min(0),
  affectedAppointments: z.array(
    z.object({
      appointmentId: z.string(),
      patientName: z.string(),
      patientPhone: z.string(),
      appointmentDate: z.string(),
      appointmentTime: z.string(),
    })
  ),
});

export const LeaveApplicationItemSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  employeeName: z.string(),
  practitionerId: z.string().optional().nullable(),
  leaveTypeId: z.string(),
  leaveTypeName: z.string(),
  fromDate: z.string(),
  toDate: z.string(),
  totalDays: z.number(),
  isHalfDay: z.boolean(),
  status: z.enum(['draft', 'pending', 'approved', 'rejected', 'cancelled']),
  reason: z.string(),
  collisionCount: z.number().default(0),
  createdAt: z.string(),
});

export type LeaveType = z.infer<typeof LeaveTypeSchema>;
export type SubmitLeaveRequestInput = z.infer<typeof SubmitLeaveRequestInputSchema>;
export type LeaveCollisionCheckResult = z.infer<typeof LeaveCollisionCheckResultSchema>;
export type LeaveApplicationItem = z.infer<typeof LeaveApplicationItemSchema>;

export interface ILeaveService {
  /**
   * Retrieves active leave types from ERPNext.
   */
  getLeaveTypes(): Promise<LeaveType[]>;

  /**
   * Checks if submitting a leave for this practitioner will collide with existing patient appointments.
   */
  checkLeaveCollisions(
    practitionerId: string,
    fromDate: string,
    toDate: string
  ): Promise<LeaveCollisionCheckResult>;

  /**
   * Submits a new leave request.
   */
  submitLeaveRequest(
    input: SubmitLeaveRequestInput
  ): Promise<{ success: boolean; applicationId: string; collisionCount: number }>;

  /**
   * Approves or rejects a pending leave application.
   * If approved and collisions exist, affected appointments are flagged for rescheduling.
   */
  reviewLeaveApplication(
    applicationId: string,
    action: 'approve' | 'reject',
    reviewerId: string,
    rejectionReason?: string
  ): Promise<{ success: boolean }>;

  /**
   * Lists leave applications with optional filtering.
   */
  listLeaveApplications(filter?: {
    employeeId?: string;
    status?: string;
    year?: number;
  }): Promise<LeaveApplicationItem[]>;
}
