'use server';

import { revalidateTag } from 'next/cache';
import { requireStaff } from '@/lib/auth/guards';
import type { StaffShift } from '../domain/roster.types';

const DEFAULT_SHIFTS: StaffShift[] = [
  {
    id: 'shift-morning',
    shiftName: 'الوردية الصباحية (الاستقبال والتمريض)',
    startTime: '08:30',
    endTime: '16:30',
    lateGraceMinutes: 15,
    earlyExitGraceMinutes: 15,
    active: true,
  },
  {
    id: 'shift-evening',
    shiftName: 'الوردية المسائية',
    startTime: '14:00',
    endTime: '22:00',
    lateGraceMinutes: 15,
    earlyExitGraceMinutes: 15,
    active: true,
  },
  {
    id: 'shift-fullday',
    shiftName: 'دوام كامل مرن',
    startTime: '09:00',
    endTime: '21:00',
    lateGraceMinutes: 20,
    earlyExitGraceMinutes: 20,
    active: true,
  },
];

export async function listStaffShiftsAction(): Promise<{
  success: boolean;
  shifts?: StaffShift[];
  error?: string;
}> {
  try {
    return { success: true, shifts: DEFAULT_SHIFTS };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list shifts';
    return { success: false, error: message };
  }
}

export async function assignStaffShiftAction(params: {
  employeeId: string;
  shiftId: string;
  startDate: string;
  endDate?: string;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager');
    if (!params.employeeId || !params.shiftId || !params.startDate) {
      return { success: false, error: 'Missing required assignment parameters' };
    }
    revalidateTag('roster-shifts', { expire: 0 });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to assign shift';
    return { success: false, error: message };
  }
}
