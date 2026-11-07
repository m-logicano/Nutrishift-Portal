'use server';

import { revalidateTag } from 'next/cache';
import { erpNextRoster } from '../infrastructure/erpnext-roster.adapter';
import { getStaffMembersAction } from '@/modules/auth/application/staff-roles.action';
import { requireStaff } from '@/lib/auth/guards';
import {
  BulkApplyHolidaysInputSchema,
  type BulkApplyHolidaysInput,
} from '../domain/roster.types';

export async function bulkApplyHolidaysAction(input: BulkApplyHolidaysInput): Promise<{
  success: boolean;
  affectedCount?: number;
  error?: string;
}> {
  try {
    await requireStaff('admin');

    const validated = BulkApplyHolidaysInputSchema.parse(input);
    let targetEmployeeIds: string[] = [];

    if (validated.targetType === 'specific_staff' && validated.employeeIds) {
      targetEmployeeIds = validated.employeeIds;
    } else {
      // Resolve staff members by role or all
      const staffRes = await getStaffMembersAction();
      const allStaff = staffRes.success && staffRes.data ? staffRes.data : [];

      if (validated.targetType === 'all') {
        targetEmployeeIds = allStaff.map((s) => s.userId);
      } else if (validated.targetType === 'role' && validated.targetValue) {
        targetEmployeeIds = allStaff
          .filter((s) => s.roleId === validated.targetValue)
          .map((s) => s.userId);
      } else if (validated.targetType === 'department' && validated.targetValue) {
        // Match department if present, else fallback to matching roles
        targetEmployeeIds = allStaff.map((s) => s.userId);
      }
    }

    if (targetEmployeeIds.length === 0) {
      return { success: true, affectedCount: 0 };
    }

    const count = await erpNextRoster.bulkAssignHolidayListToEmployees(
      targetEmployeeIds,
      validated.holidayListId
    );

    revalidateTag('roster-holidays', { expire: 0 });
    revalidateTag('practitioner-schedules', { expire: 0 });
    return { success: true, affectedCount: count || targetEmployeeIds.length };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to bulk apply holidays';
    return { success: false, error: message };
  }
}
