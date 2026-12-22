'use server';

import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { rosterAvailabilityService } from './roster-availability.service';
import { SaveDoctorBreakInputSchema } from '../domain/roster.types';
import { requireStaff } from '@/lib/auth/guards';

export async function saveDoctorBreakAction(input: z.infer<typeof SaveDoctorBreakInputSchema>): Promise<{
  success: boolean;
  breakId?: string;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager', 'dietitian');

    const validated = SaveDoctorBreakInputSchema.parse(input);
    const result = await rosterAvailabilityService.saveDoctorBreak(
      validated.practitionerId,
      {
        practitionerId: validated.practitionerId,
        breakFrom: validated.breakFrom,
        breakTo: validated.breakTo,
        everyDay: validated.everyDay,
        weeklyDays: validated.weeklyDays,
        date: validated.date,
        reason: validated.reason,
      }
    );

    revalidateTag('practitioner-schedules', { expire: 0 });
    return { success: true, breakId: result.breakId };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save doctor break';
    return { success: false, error: message };
  }
}

export async function deleteDoctorBreakAction(params: {
  breakId: string;
  practitionerId: string;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireStaff('admin', 'clinic_manager', 'dietitian');

    if (!params.breakId || !params.practitionerId) {
      throw new Error('Missing breakId or practitionerId');
    }

    await rosterAvailabilityService.deleteDoctorBreak(params.breakId, params.practitionerId);
    revalidateTag('practitioner-schedules', { expire: 0 });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete doctor break';
    return { success: false, error: message };
  }
}

export async function getDoctorBreaksAction(params: {
  practitionerId: string;
  isoDate?: string;
}): Promise<{
  success: boolean;
  breaks?: Array<{
    id: string;
    practitionerId: string;
    breakFrom: string;
    breakTo: string;
    everyDay: boolean;
    weeklyDays?: number[];
    date?: string | null;
    reason: string;
  }>;
  error?: string;
}> {
  try {
    const list = await rosterAvailabilityService.getDoctorBreaks(
      params.practitionerId,
      params.isoDate
    );
    return { success: true, breaks: list };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to get doctor breaks';
    return { success: false, error: message };
  }
}
