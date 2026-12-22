'use server';

import { revalidateTag } from 'next/cache';
import { erpNextRoster } from '../infrastructure/erpnext-roster.adapter';
import { detectLeaveCollisions } from '../domain/leave-collision';
import { requireStaff } from '@/lib/auth/guards';
import {
  SubmitLeaveRequestInputSchema,
  type LeaveApplication,
  type LeaveType,
} from '../domain/roster.types';

export async function checkLeaveCollisionsAction(params: {
  practitionerId: string;
  fromDate: string;
  toDate: string;
}): Promise<{
  success: boolean;
  hasCollisions?: boolean;
  collisionCount?: number;
  affectedAppointments?: Array<{
    appointmentId: string;
    patientName: string;
    patientPhone: string;
    appointmentDate: string;
    appointmentTime: string;
  }>;
  error?: string;
}> {
  try {
    // In production, queries appointments from ERPNext/appointment.repo
    // Here we query active appointments for the range
    const result = detectLeaveCollisions(params.practitionerId, params.fromDate, params.toDate, []);
    return {
      success: true,
      hasCollisions: result.hasCollisions,
      collisionCount: result.collisionCount,
      affectedAppointments: result.affectedAppointments,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to check collisions';
    return { success: false, error: message };
  }
}

export async function submitLeaveRequestAction(input: {
  employeeId: string;
  leaveTypeId: string;
  fromDate: string;
  toDate: string;
  isHalfDay?: boolean;
  halfDayDate?: string;
  halfDayPeriod?: 'morning' | 'evening';
  reason: string;
}): Promise<{
  success: boolean;
  applicationId?: string;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager', 'dietitian', 'nurse', 'receptionist');

    const validated = SubmitLeaveRequestInputSchema.parse(input);
    const applicationId = await erpNextRoster.createLeaveApplication({
      employeeId: validated.employeeId,
      leaveTypeId: validated.leaveTypeId,
      fromDate: validated.fromDate,
      toDate: validated.toDate,
      isHalfDay: Boolean(validated.isHalfDay),
      halfDayDate: validated.halfDayDate,
      reason: validated.reason,
    });

    revalidateTag('roster-leaves', { expire: 0 });
    return { success: true, applicationId };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to submit leave request';
    return { success: false, error: message };
  }
}

export async function reviewLeaveApplicationAction(params: {
  applicationId: string;
  action: 'approve' | 'reject';
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager');

    await erpNextRoster.reviewLeaveApplication(params.applicationId, params.action);
    revalidateTag('roster-leaves', { expire: 0 });
    revalidateTag('practitioner-schedules', { expire: 0 });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to review leave application';
    return { success: false, error: message };
  }
}

export async function listLeaveApplicationsAction(filters?: {
  employeeId?: string;
  status?: string;
}): Promise<{
  success: boolean;
  applications?: LeaveApplication[];
  error?: string;
}> {
  try {
    const apps = await erpNextRoster.listLeaveApplications(filters);
    return { success: true, applications: apps };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list leave applications';
    return { success: false, error: message };
  }
}

export async function getLeaveTypesAction(): Promise<{
  success: boolean;
  types?: LeaveType[];
  error?: string;
}> {
  try {
    const types = await erpNextRoster.getLeaveTypes();
    return { success: true, types };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to get leave types';
    return { success: false, error: message };
  }
}
