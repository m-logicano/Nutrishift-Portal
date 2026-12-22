'use server';

import { revalidateTag } from 'next/cache';
import { requireStaff } from '@/lib/auth/guards';
import {
  SaveStaffScheduleInputSchema,
  type SaveStaffScheduleInput,
  type StaffWeeklySchedule,
  type DayWorkingConfig,
} from '../domain/roster.types';
import { rosterCacheRepo } from '../infrastructure/roster-cache.repo';
import { erpNextRoster } from '../infrastructure/erpnext-roster.adapter';
import { validateDayPeriods } from '../domain/schedule-validator';
import { resolvePractitionerFromStaff } from '../domain/practitioner-staff-mapper';
import { listLiveStaffMembers } from '@/modules/auth/application/staff-directory.service';
import { erpnextUserAdminGateway } from '@/modules/auth/infrastructure/erpnext-user-admin.gateway';

const DEFAULT_DAYS_ORDER = [
  { dayOfWeek: 'Saturday', dayNumber: 6, defaultWorking: true },
  { dayOfWeek: 'Sunday', dayNumber: 0, defaultWorking: true },
  { dayOfWeek: 'Monday', dayNumber: 1, defaultWorking: true },
  { dayOfWeek: 'Tuesday', dayNumber: 2, defaultWorking: true },
  { dayOfWeek: 'Wednesday', dayNumber: 3, defaultWorking: true },
  { dayOfWeek: 'Thursday', dayNumber: 4, defaultWorking: true },
  { dayOfWeek: 'Friday', dayNumber: 5, defaultWorking: false },
];

export async function getStaffScheduleAction(params: {
  userId: string;
  employeeId?: string;
  practitionerId?: string | null;
}): Promise<{
  success: boolean;
  schedule?: StaffWeeklySchedule;
  error?: string;
}> {
  try {
    const { userId, employeeId = userId, practitionerId } = params;
    const cached = await rosterCacheRepo.getStaffSchedule(userId);

    if (cached) {
      return { success: true, schedule: cached };
    }

    // Default template: Sat-Thu working 09:00-17:00, Friday Off
    const defaultDays: DayWorkingConfig[] = DEFAULT_DAYS_ORDER.map((d) => ({
      dayOfWeek: d.dayOfWeek,
      dayNumber: d.dayNumber,
      isWorkingDay: d.defaultWorking,
      fromTime: d.defaultWorking ? '09:00' : '00:00',
      toTime: d.defaultWorking ? '17:00' : '00:00',
      slotDurationMinutes: 30,
      periods: d.defaultWorking
        ? [
            {
              id: `p-${d.dayNumber}-1`,
              periodName: 'فترة رئيسية',
              fromTime: '09:00',
              toTime: '17:00',
              slotDurationMinutes: 30,
              breaks: [],
              bookingMode: 'time_slotted',
              onlineAccess: 'all_hours',
            },
          ]
        : [],
    }));

    const initialSchedule: StaffWeeklySchedule = {
      userId,
      employeeId,
      practitionerId: practitionerId || null,
      days: defaultDays,
      updatedAt: new Date().toISOString(),
    };

    return { success: true, schedule: initialSchedule };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve schedule';
    return { success: false, error: message };
  }
}

export async function getAllStaffSchedulesAction(
  userIds?: string[]
): Promise<{
  success: boolean;
  schedulesMap: Record<string, StaffWeeklySchedule>;
  error?: string;
}> {
  try {
    let ids = userIds;
    if (!ids || ids.length === 0) {
      const staffList = await listLiveStaffMembers();
      ids = staffList.map((s) => s.userId);
    }
    const schedulesMap = await rosterCacheRepo.getAllStaffSchedules(ids);
    return { success: true, schedulesMap };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve schedules map';
    return { success: false, schedulesMap: {}, error: message };
  }
}

export async function saveStaffScheduleAction(
  rawInput: SaveStaffScheduleInput
): Promise<{
  success: boolean;
  syncWarning?: string;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager', 'dietitian', 'nurse', 'receptionist');

    const input = SaveStaffScheduleInputSchema.parse(rawInput);

    // Fail Loud: validate day periods and break bounds before persisting
    for (const day of input.days) {
      const validation = validateDayPeriods(day);
      if (!validation.isValid) {
        const errorDetails = [
          ...Object.values(validation.periodErrors),
          ...Object.values(validation.breakErrors),
          ...validation.generalErrors,
        ].filter(Boolean);
        return {
          success: false,
          error: errorDetails[0] || 'Invalid schedule timing or break bounds',
        };
      }
    }

    // Canonical practitioner resolution: input -> static map -> live ERPNext Healthcare Practitioners
    let resolvedPractitionerId =
      input.practitionerId || resolvePractitionerFromStaff(input.userId);
    if (!resolvedPractitionerId) {
      const practitioners = await erpnextUserAdminGateway.listHealthcarePractitioners();
      const targetLower = input.userId.trim().toLowerCase();
      const livePrac = practitioners.find(
        (p) => (p.userId || '').trim().toLowerCase() === targetLower
      );
      if (livePrac) {
        resolvedPractitionerId = livePrac.name;
      }
    }

    const fullSchedule: StaffWeeklySchedule = {
      userId: input.userId,
      employeeId: input.employeeId,
      practitionerId: resolvedPractitionerId || null,
      days: input.days,
      defaultShiftId: input.defaultShiftId || null,
      holidayListId: input.holidayListId || null,
      updatedAt: new Date().toISOString(),
    };

    await rosterCacheRepo.saveStaffSchedule(fullSchedule);

    let syncWarning: string | undefined;

    // Persist durable period policies (bookingMode, onlineAccess, capacities) to ERPNext Note
    try {
      await erpNextRoster.saveSchedulePolicyNote(fullSchedule);
    } catch (noteErr) {
      syncWarning = noteErr instanceof Error ? noteErr.message : String(noteErr);
      console.warn('[saveStaffScheduleAction] Schedule policy Note sync warning:', noteErr);
    }

    // If practitioner, sync time_slots child table to ERPNext Practitioner Schedule
    if (fullSchedule.practitionerId) {
      const syncResult = await erpNextRoster.syncPractitionerSchedule(
        fullSchedule.practitionerId,
        fullSchedule.days
      );
      if (syncResult.syncWarning) {
        syncWarning = syncWarning ? `${syncWarning} | ${syncResult.syncWarning}` : syncResult.syncWarning;
      }
      revalidateTag(`practitioner-${fullSchedule.practitionerId}`, { expire: 0 });
    }

    revalidateTag('roster-schedule', { expire: 0 });
    revalidateTag('practitioner-schedules', { expire: 0 });

    return { success: true, syncWarning };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save staff schedule';
    return { success: false, error: message };
  }
}
