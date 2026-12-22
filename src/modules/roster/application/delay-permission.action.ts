'use server';

import { revalidateTag } from 'next/cache';
import { erpNextRoster } from '../infrastructure/erpnext-roster.adapter';
import { rosterCacheRepo } from '../infrastructure/roster-cache.repo';
import { requireStaff } from '@/lib/auth/guards';
import {
  RequestDelayPermissionInputSchema,
  type DelayPermission,
} from '../domain/roster.types';

export async function requestDelayPermissionAction(input: {
  employeeId: string;
  date: string;
  type: 'late_entry' | 'early_exit';
  expectedTime: string;
  reason: string;
}): Promise<{
  success: boolean;
  permissionId?: string;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager', 'dietitian', 'nurse', 'receptionist');

    const validated = RequestDelayPermissionInputSchema.parse(input);
    const permissionId = `perm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // Calculate delay minutes assuming 09:00 nominal start
    const [h, m] = validated.expectedTime.split(':').map(Number);
    const delayMinutes = Math.max(0, (h || 0) * 60 + (m || 0) - 540);

    const permissionDoc: DelayPermission = {
      id: permissionId,
      employeeId: validated.employeeId,
      employeeName: validated.employeeId,
      date: validated.date,
      type: validated.type,
      expectedTime: validated.expectedTime,
      delayMinutes,
      reason: validated.reason,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    // Cache in Redis
    await rosterCacheRepo.setDelayPermission(permissionDoc);

    // Sync to ERPNext Attendance Request
    try {
      await erpNextRoster.createAttendanceRequest({
        employeeId: validated.employeeId,
        date: validated.date,
        type: validated.type,
        reason: validated.reason,
      });
    } catch (erpErr) {
      console.warn('[DelayPermissionAction] ERPNext sync warning (saved locally in Redis):', erpErr);
    }

    revalidateTag('roster-delays', { expire: 0 });
    return { success: true, permissionId };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to request delay permission';
    return { success: false, error: message };
  }
}

export async function reviewDelayPermissionAction(params: {
  permissionId: string;
  staffId: string;
  date: string;
  action: 'approve' | 'reject';
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager');

    const existing = await rosterCacheRepo.getDelayPermission(params.staffId, params.date);
    if (!existing) {
      throw new Error('Permission request not found');
    }

    existing.status = params.action === 'approve' ? 'approved' : 'rejected';
    existing.reviewedAt = new Date().toISOString();

    await rosterCacheRepo.setDelayPermission(existing);
    revalidateTag('roster-delays', { expire: 0 });
    revalidateTag('practitioner-schedules', { expire: 0 });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to review delay permission';
    return { success: false, error: message };
  }
}

export async function getStaffDelayPermissionAction(params: {
  staffId: string;
  isoDate: string;
}): Promise<{
  success: boolean;
  permission?: DelayPermission | null;
  error?: string;
}> {
  try {
    const perm = await rosterCacheRepo.getDelayPermission(params.staffId, params.isoDate);
    return { success: true, permission: perm };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to get delay permission';
    return { success: false, error: message };
  }
}
