'use server';

import { revalidateTag } from 'next/cache';
import { erpNextRoster } from '../infrastructure/erpnext-roster.adapter';
import { EGYPT_OFFICIAL_HOLIDAYS_2026 } from '@/config/roster';
import { requireStaff } from '@/lib/auth/guards';
import type { HolidayListDoc } from '../domain/roster.types';

export async function seedDefaultOfficialHolidaysAction(
  year: number = 2026,
  weeklyOff: 'Friday' | 'Saturday' | 'Friday_and_Saturday' = 'Friday'
): Promise<{
  success: boolean;
  holidayListId?: string;
  seededCount?: number;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager');

    const holidayListName = `الإجازات الرسمية - مصر ${year}`;
    const holidays = EGYPT_OFFICIAL_HOLIDAYS_2026.map((h) => ({
      date: h.date,
      description: h.nameAr,
    }));

    const holidayListId = await erpNextRoster.upsertHolidayList({
      name: holidayListName,
      fromDate: `${year}-01-01`,
      toDate: `${year}-12-31`,
      weeklyOff,
      holidays,
    });

    revalidateTag('roster-holidays', { expire: 0 });
    return {
      success: true,
      holidayListId,
      seededCount: holidays.length,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to seed official holidays';
    return { success: false, error: message };
  }
}

export async function getHolidayListsAction(): Promise<{
  success: boolean;
  lists?: HolidayListDoc[];
  error?: string;
}> {
  try {
    const lists = await erpNextRoster.getHolidayLists();
    return { success: true, lists };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to get holiday lists';
    return { success: false, error: message };
  }
}

export async function addCustomHolidayAction(params: {
  holidayListId: string;
  date: string;
  description: string;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager');

    const lists = await erpNextRoster.getHolidayLists();
    const target = lists.find((l) => l.id === params.holidayListId);
    if (!target) {
      throw new Error(`Holiday List '${params.holidayListId}' not found`);
    }

    const updatedHolidays = [
      ...target.holidays.map((h) => ({ date: h.date, description: h.description })),
      { date: params.date, description: params.description },
    ];

    await erpNextRoster.upsertHolidayList({
      name: target.name,
      fromDate: target.fromDate,
      toDate: target.toDate,
      weeklyOff: target.weeklyOff,
      holidays: updatedHolidays,
    });

    revalidateTag('roster-holidays', { expire: 0 });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add custom holiday';
    return { success: false, error: message };
  }
}
