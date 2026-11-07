/**
 * Contract: Delay Permission (إذن تأخير وانصراف مبكر) Service
 * Defines the public boundary for delay permission requests, manager approval, and queue telemetry coordination.
 */

import { z } from 'zod';

export const DelayPermissionItemSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  employeeName: z.string(),
  practitionerId: z.string().optional().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(['late_entry', 'early_exit']),
  expectedTime: z.string().regex(/^\d{2}:\d{2}$/),
  delayMinutes: z.number().int().min(1),
  reason: z.string().min(3),
  status: z.enum(['pending', 'approved', 'rejected']),
  approvedBy: z.string().optional(),
  createdAt: z.string(),
});

export const RequestDelayPermissionInputSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(['late_entry', 'early_exit']),
  expectedTime: z.string().regex(/^\d{2}:\d{2}$/),
  reason: z.string().min(3, 'يرجى كتابة سبب التأخير أو الانصراف المبكر'),
});

export type DelayPermissionItem = z.infer<typeof DelayPermissionItemSchema>;
export type RequestDelayPermissionInput = z.infer<typeof RequestDelayPermissionInputSchema>;

export interface IDelayPermissionService {
  /**
   * Submits a new delay permission request.
   */
  requestDelayPermission(
    input: RequestDelayPermissionInput
  ): Promise<{ success: boolean; permissionId: string }>;

  /**
   * Approves or rejects a delay permission request.
   * If approved for a practitioner on today's date, it triggers immediate queue telemetry offset update.
   */
  reviewDelayPermission(
    permissionId: string,
    action: 'approve' | 'reject',
    reviewerId: string
  ): Promise<{ success: boolean }>;

  /**
   * Retrieves active delay permission for a staff/practitioner on a specific date.
   */
  getStaffDelayPermissionForDate(
    staffId: string,
    isoDate: string
  ): Promise<DelayPermissionItem | null>;

  /**
   * Lists delay permission requests for clinic administration.
   */
  listDelayPermissions(filter?: {
    date?: string;
    status?: string;
  }): Promise<DelayPermissionItem[]>;
}
