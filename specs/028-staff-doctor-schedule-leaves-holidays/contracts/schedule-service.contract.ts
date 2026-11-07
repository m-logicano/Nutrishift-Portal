/**
 * Staff & Practitioner Working Schedule Service Contract
 * Location: specs/028-staff-doctor-schedule-leaves-holidays/contracts/schedule-service.contract.ts
 */

export interface InPeriodBreakInput {
  id?: string;
  fromTime: string; // 'HH:mm'
  toTime: string;   // 'HH:mm'
  reason: string;
}

export interface WorkingPeriodInput {
  id?: string;
  periodName?: string;
  fromTime: string; // 'HH:mm'
  toTime: string;   // 'HH:mm'
  slotDurationMinutes?: number;
  breaks?: InPeriodBreakInput[];
}

export interface DayWorkingConfigInput {
  dayOfWeek: string; // 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday'
  dayNumber: number; // 0..6
  isWorkingDay: boolean;
  periods?: WorkingPeriodInput[];
  fromTime?: string; // 'HH:mm'
  toTime?: string;   // 'HH:mm'
  slotDurationMinutes?: number;
}

export interface SaveStaffScheduleInput {
  userId: string;
  employeeId: string;
  practitionerId?: string | null;
  days: DayWorkingConfigInput[];
  defaultShiftId?: string | null;
  holidayListId?: string | null;
}

export interface StaffScheduleDetails {
  userId: string;
  employeeId: string;
  fullName: string;
  role: string;
  practitionerId?: string | null;
  days: DayWorkingConfigInput[];
  defaultShiftId?: string | null;
  holidayListId?: string | null;
  holidayListName?: string;
  breaks: Array<{
    id: string;
    breakFrom: string;
    breakTo: string;
    reason: string;
    everyDay: boolean;
  }>;
}

export interface IStaffScheduleService {
  getStaffSchedule(userId: string): Promise<StaffScheduleDetails>;
  saveStaffSchedule(input: SaveStaffScheduleInput): Promise<{ success: boolean; error?: string }>;
  validateDaySchedule(day: DayWorkingConfigInput): { isValid: boolean; errors: string[] };
}
