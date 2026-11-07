/**
 * Unified Roster Availability Orchestrator Service
 * Location: src/modules/roster/application/roster-availability.service.ts
 *
 * Implements IRosterAvailabilityService from:
 * specs/028-staff-doctor-schedule-leaves-holidays/contracts/roster-service.contract.ts
 */

import { rosterCacheRepo } from '../infrastructure/roster-cache.repo';
import { erpNextRoster } from '../infrastructure/erpnext-roster.adapter';
import { EGYPT_OFFICIAL_HOLIDAYS_2026 } from '@/config/roster';
import type {
  IRosterAvailabilityService,
  PractitionerAvailabilityDay,
  DoctorBreak,
} from '../../../../specs/028-staff-doctor-schedule-leaves-holidays/contracts/roster-service.contract';

export class RosterAvailabilityService implements IRosterAvailabilityService {
  async getPractitionerDayAvailability(
    practitionerId: string,
    isoDate: string
  ): Promise<PractitionerAvailabilityDay> {
    const dayOfWeekIndex = new Date(`${isoDate}T00:00:00Z`).getUTCDay(); // 0 = Sun ... 6 = Sat

    // 1. Check official national holidays
    const officialHoliday = EGYPT_OFFICIAL_HOLIDAYS_2026.find((h) => h.date === isoDate);
    const isHoliday = Boolean(officialHoliday);
    const holidayName = officialHoliday?.nameAr;

    // 2. Fetch doctor breaks
    const allBreaks = await rosterCacheRepo.getDoctorBreaks(practitionerId);
    const dayBreaks = allBreaks.filter((b) => {
      if (b.date && b.date === isoDate) return true;
      if (b.everyDay) return true;
      if (b.weeklyDays && b.weeklyDays.includes(dayOfWeekIndex)) return true;
      return false;
    });

    // 3. Fetch approved leaves for date
    let isOnLeave = false;
    let leaveType: string | undefined;

    try {
      const leaves = await erpNextRoster.listLeaveApplications({ status: 'Approved' });
      const matchingLeave = leaves.find(
        (l) => l.fromDate <= isoDate && l.toDate >= isoDate
      );
      if (matchingLeave) {
        isOnLeave = true;
        leaveType = matchingLeave.leaveTypeName;
      }
    } catch {
      // In dev or offline fallback, continue without throwing
    }

    // 4. Fetch delay permission
    const delay = await rosterCacheRepo.getDelayPermission(practitionerId, isoDate);
    const approvedDelayArrival = delay && delay.status === 'approved' ? delay.expectedTime : null;

    return {
      date: isoDate,
      practitionerId,
      isWorkingDay: !isHoliday && !isOnLeave,
      isHoliday,
      holidayName,
      isOnLeave,
      leaveType,
      workingWindows: [], // Populated by caller via PractitionerSchedule
      breaks: dayBreaks,
      approvedDelayArrival,
    };
  }

  async saveDoctorBreak(
    practitionerId: string,
    breakData: Omit<DoctorBreak, 'id'>
  ): Promise<{ success: boolean; breakId: string }> {
    const breakId = `brk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const fullBreak: DoctorBreak = {
      ...breakData,
      id: breakId,
      practitionerId,
      weeklyDays: breakData.weeklyDays || [],
      createdAt: new Date().toISOString(),
    };

    await rosterCacheRepo.saveDoctorBreak(practitionerId, fullBreak);
    return { success: true, breakId };
  }

  async deleteDoctorBreak(
    breakId: string,
    practitionerId: string
  ): Promise<{ success: boolean }> {
    await rosterCacheRepo.deleteDoctorBreak(practitionerId, breakId);
    return { success: true };
  }

  async getDoctorBreaks(
    practitionerId: string,
    isoDate?: string
  ): Promise<DoctorBreak[]> {
    const all = await rosterCacheRepo.getDoctorBreaks(practitionerId);
    if (!isoDate) return all;

    const dayOfWeekIndex = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
    return all.filter((b) => {
      if (b.date && b.date === isoDate) return true;
      if (b.everyDay) return true;
      if (b.weeklyDays && b.weeklyDays.includes(dayOfWeekIndex)) return true;
      return false;
    });
  }
}

export const rosterAvailabilityService = new RosterAvailabilityService();
