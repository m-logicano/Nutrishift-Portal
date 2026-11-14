/**
 * ERPNext REST Adapter for HRMS and Healthcare Roster Management
 * Location: src/modules/roster/infrastructure/erpnext-roster.adapter.ts
 *
 * Implements non-destructive REST calls to standard ERPNext DocTypes:
 * - Holiday List & tabHoliday
 * - Leave Type & Leave Application
 * - Shift Type & Shift Assignment
 * - Attendance Request
 * - Healthcare Practitioner & Employee link
 */

import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import type {
  HolidayListDoc,
  LeaveType,
  LeaveApplication,
  DayWorkingConfig,
} from '../domain/roster.types';

// ========================================================
// Raw ERPNext Response Schemas
// ========================================================

const RawHolidayRecordSchema = z.object({
  holiday_date: z.string(),
  description: z.string().default(''),
});

const RawHolidayListSchema = z.object({
  name: z.string(),
  holiday_list_name: z.string().optional(),
  from_date: z.string().optional().default('2026-01-01'),
  to_date: z.string().optional().default('2026-12-31'),
  weekly_off: z.string().optional().default('Friday'),
  holidays: z.array(RawHolidayRecordSchema).optional().default([]),
  total_holidays: z.number().optional().default(0),
});

const RawLeaveTypeSchema = z.object({
  name: z.string(),
  leave_type_name: z.string().optional(),
  max_days_allowed: z.number().optional().default(21),
  allow_half_day: z.number().optional().default(1),
  is_optional_leave: z.number().optional().default(0),
});

const RawLeaveApplicationSchema = z.object({
  name: z.string(),
  employee: z.string(),
  employee_name: z.string().optional().default(''),
  leave_type: z.string(),
  from_date: z.string(),
  to_date: z.string(),
  total_leave_days: z.number().optional().default(1),
  half_day: z.number().optional().default(0),
  half_day_date: z.string().nullable().optional(),
  description: z.string().optional().default(''),
  status: z.string().default('Open'),
  creation: z.string().optional(),
});


export class ErpNextRosterAdapter {
  // --------------------------------------------------------
  // 1. Holiday Lists
  // --------------------------------------------------------

  async getHolidayLists(): Promise<HolidayListDoc[]> {
    try {
      const listNames = await erpnext.get(
        '/api/resource/Holiday List?fields=["name","holiday_list_name","from_date","to_date","weekly_off","total_holidays"]&limit_page_length=50',
        z.array(RawHolidayListSchema),
        { tags: ['roster-holidays'], revalidate: 3600 }
      );

      const detailedLists: HolidayListDoc[] = [];

      for (const item of listNames) {
        try {
          const doc = await erpnext.get(
            `/api/resource/Holiday List/${encodeURIComponent(item.name)}`,
            RawHolidayListSchema,
            { tags: ['roster-holidays'], revalidate: 3600 }
          );

          detailedLists.push({
            id: doc.name,
            name: doc.holiday_list_name || doc.name,
            fromDate: doc.from_date,
            toDate: doc.to_date,
            weeklyOff: (doc.weekly_off as HolidayListDoc['weeklyOff']) || 'Friday',
            totalHolidays: doc.holidays.length,
            holidays: doc.holidays.map((h) => ({
              date: h.holiday_date,
              description: h.description,
              isOfficialNationalHoliday: true,
            })),
          });
        } catch {
          // If detailed doc fetch fails, push basic metadata
          detailedLists.push({
            id: item.name,
            name: item.holiday_list_name || item.name,
            fromDate: item.from_date,
            toDate: item.to_date,
            weeklyOff: (item.weekly_off as HolidayListDoc['weeklyOff']) || 'Friday',
            totalHolidays: item.total_holidays || 0,
            holidays: [],
          });
        }
      }

      return detailedLists;
    } catch (err) {
      console.warn('[ErpNextRosterAdapter] Failed to fetch Holiday Lists from ERPNext:', err);
      return [];
    }
  }

  async upsertHolidayList(holidayList: {
    name: string;
    fromDate: string;
    toDate: string;
    weeklyOff: string;
    holidays: Array<{ date: string; description: string }>;
  }): Promise<string> {
    const payload = {
      holiday_list_name: holidayList.name,
      from_date: holidayList.fromDate,
      to_date: holidayList.toDate,
      weekly_off: holidayList.weeklyOff,
      holidays: holidayList.holidays.map((h) => ({
        holiday_date: h.date,
        description: h.description,
      })),
    };

    try {
      // Check if exists
      const existing = await erpnext.get(
        `/api/resource/Holiday List/${encodeURIComponent(holidayList.name)}`,
        RawHolidayListSchema,
        { revalidate: 0 }
      );

      // Update existing
      await erpnext.put(
        `/api/resource/Holiday List/${encodeURIComponent(existing.name)}`,
        z.object({ name: z.string() }),
        payload
      );
      return existing.name;
    } catch {
      // Create new
      const created = await erpnext.post(
        '/api/resource/Holiday List',
        z.object({ name: z.string() }),
        payload
      );
      return created.name;
    }
  }

  async bulkAssignHolidayListToEmployees(
    employeeIds: string[],
    holidayListName: string
  ): Promise<number> {
    let successCount = 0;
    for (const empId of employeeIds) {
      try {
        await erpnext.put(
          `/api/resource/Employee/${encodeURIComponent(empId)}`,
          z.object({ name: z.string() }),
          { holiday_list: holidayListName }
        );
        successCount++;
      } catch (err) {
        console.error(`[ErpNextRosterAdapter] Failed to update holiday list for employee ${empId}:`, err);
      }
    }
    return successCount;
  }

  // --------------------------------------------------------
  // 2. Leave Types & Applications
  // --------------------------------------------------------

  async getLeaveTypes(): Promise<LeaveType[]> {
    try {
      const types = await erpnext.get(
        '/api/resource/Leave Type?fields=["name","leave_type_name","max_days_allowed","allow_half_day"]&limit_page_length=50',
        z.array(RawLeaveTypeSchema),
        { tags: ['roster-leaves'], revalidate: 3600 }
      );

      return types.map((t) => ({
        id: t.name,
        name: t.leave_type_name || t.name,
        category: 'annual',
        maxDaysPerYear: t.max_days_allowed || 21,
        allowHalfDay: Boolean(t.allow_half_day),
      }));
    } catch (err) {
      console.warn('[ErpNextRosterAdapter] Failed to fetch Leave Types:', err);
      return [];
    }
  }

  async createLeaveApplication(input: {
    employeeId: string;
    leaveTypeId: string;
    fromDate: string;
    toDate: string;
    isHalfDay: boolean;
    halfDayDate?: string;
    reason: string;
  }): Promise<string> {
    const payload = {
      employee: input.employeeId,
      leave_type: input.leaveTypeId,
      from_date: input.fromDate,
      to_date: input.toDate,
      half_day: input.isHalfDay ? 1 : 0,
      half_day_date: input.halfDayDate || undefined,
      description: input.reason,
      status: 'Open',
    };

    const res = await erpnext.post(
      '/api/resource/Leave Application',
      z.object({ name: z.string() }),
      payload
    );
    return res.name;
  }

  async reviewLeaveApplication(
    applicationId: string,
    action: 'approve' | 'reject'
  ): Promise<void> {
    const newStatus = action === 'approve' ? 'Approved' : 'Rejected';
    await erpnext.put(
      `/api/resource/Leave Application/${encodeURIComponent(applicationId)}`,
      z.object({ name: z.string() }),
      { status: newStatus }
    );
  }

  async listLeaveApplications(filters?: { employeeId?: string; status?: string }): Promise<LeaveApplication[]> {
    try {
      let endpoint = '/api/resource/Leave Application?fields=["name","employee","employee_name","leave_type","from_date","to_date","total_leave_days","half_day","description","status","creation"]&order_by=creation desc&limit_page_length=100';
      
      const filterConditions: string[] = [];
      if (filters?.employeeId) {
        filterConditions.push(`["employee","=","${filters.employeeId}"]`);
      }
      if (filters?.status) {
        filterConditions.push(`["status","=","${filters.status}"]`);
      }
      if (filterConditions.length > 0) {
        endpoint += `&filters=[${filterConditions.join(',')}]`;
      }

      const rows = await erpnext.get(endpoint, z.array(RawLeaveApplicationSchema), {
        tags: ['roster-leaves'],
        revalidate: 60,
      });

      return rows.map((r) => ({
        id: r.name,
        employeeId: r.employee,
        employeeName: r.employee_name || r.employee,
        leaveTypeId: r.leave_type,
        leaveTypeName: r.leave_type,
        fromDate: r.from_date,
        toDate: r.to_date,
        totalDays: r.total_leave_days,
        isHalfDay: Boolean(r.half_day),
        status: (r.status.toLowerCase() === 'approved'
          ? 'approved'
          : r.status.toLowerCase() === 'rejected'
          ? 'rejected'
          : 'pending') as LeaveApplication['status'],
        reason: r.description,
        collisionCount: 0,
        createdAt: r.creation || new Date().toISOString(),
      }));
    } catch (err) {
      console.warn('[ErpNextRosterAdapter] Failed to list Leave Applications:', err);
      return [];
    }
  }

  // --------------------------------------------------------
  // 3. Attendance Requests (Delay & Early Exit Permissions)
  // --------------------------------------------------------

  async createAttendanceRequest(input: {
    employeeId: string;
    date: string;
    type: 'late_entry' | 'early_exit';
    reason: string;
  }): Promise<string> {
    const payload = {
      employee: input.employeeId,
      from_date: input.date,
      to_date: input.date,
      reason: input.type === 'late_entry' ? 'Late Entry' : 'Early Exit',
      explanation: input.reason,
      status: 'Submitted',
    };

    const res = await erpnext.post(
      '/api/resource/Attendance Request',
      z.object({ name: z.string() }),
      payload
    );
    return res.name;
  }

  async reviewAttendanceRequest(
    requestId: string,
    action: 'approve' | 'reject'
  ): Promise<void> {
    const newStatus = action === 'approve' ? 'Approved' : 'Rejected';
    await erpnext.put(
      `/api/resource/Attendance Request/${encodeURIComponent(requestId)}`,
      z.object({ name: z.string() }),
      { status: newStatus }
    );
  }

  // --------------------------------------------------------
  // 4. Healthcare Practitioner Schedule & Time Slots Sync
  // --------------------------------------------------------

  async syncPractitionerSchedule(
    practitionerId: string,
    days: DayWorkingConfig[]
  ): Promise<{ scheduleName: string; timeSlotsCount: number; syncWarning?: string }> {
    let scheduleName = `${practitionerId}-Schedule`;
    let syncWarning: string | undefined;

    try {
      // 1. Identify actual linked schedule document from Healthcare Practitioner
      const practitionerDoc = await erpnext.get(
        `/api/resource/Healthcare Practitioner/${encodeURIComponent(practitionerId)}`,
        z.object({
          name: z.string(),
          practitioner_schedules: z.array(z.object({ schedule: z.string() })).default([]),
        }),
        { revalidate: 0 }
      );

      if (practitionerDoc.practitioner_schedules.length > 0 && practitionerDoc.practitioner_schedules[0].schedule) {
        scheduleName = practitionerDoc.practitioner_schedules[0].schedule;
      }
    } catch (pracErr) {
      console.warn(`[ErpNextRosterAdapter] Could not query practitioner doc for ${practitionerId}:`, pracErr);
    }

    const timeSlotRows = days.flatMap((day) => {
      if (!day.isWorkingDay) return [];
      const periods = day.periods && day.periods.length > 0
        ? day.periods
        : [{ fromTime: day.fromTime || '09:00', toTime: day.toTime || '17:00' }];

      return periods.map((p) => ({
        day: day.dayOfWeek,
        day_of_week: day.dayOfWeek,
        from_time: `${(p.fromTime || '09:00').slice(0, 5)}:00`,
        to_time: `${(p.toTime || '17:00').slice(0, 5)}:00`,
      }));
    });

    try {
      // 2. Update existing linked Practitioner Schedule
      await erpnext.put(
        `/api/resource/Practitioner Schedule/${encodeURIComponent(scheduleName)}`,
        z.object({ name: z.string() }),
        { time_slots: timeSlotRows }
      );
    } catch {
      try {
        // Create new Practitioner Schedule if absent
        await erpnext.post(
          '/api/resource/Practitioner Schedule',
          z.object({ name: z.string() }),
          {
            schedule_name: scheduleName,
            time_slots: timeSlotRows,
          }
        );

        // Link to Healthcare Practitioner doc
        await erpnext.put(
          `/api/resource/Healthcare Practitioner/${encodeURIComponent(practitionerId)}`,
          z.object({ name: z.string() }),
          {
            practitioner_schedules: [{ schedule: scheduleName }],
          }
        );
      } catch (postErr) {
        syncWarning = postErr instanceof Error ? postErr.message : String(postErr);
        console.error(
          `[ErpNextRosterAdapter] Could not sync schedule ${scheduleName} to remote ERPNext:`,
          postErr
        );
      }
    }

    return { scheduleName, timeSlotsCount: timeSlotRows.length, syncWarning };
  }
}

export const erpNextRoster = new ErpNextRosterAdapter();
