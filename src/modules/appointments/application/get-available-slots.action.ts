import 'server-only';

import { z } from 'zod';
import { getPractitioner } from '../infrastructure/practitioner.repo';
import { getPractitionerDaySchedule, type WorkingWindow } from '../infrastructure/schedule.repo';
import { getBookedIntervals } from '../infrastructure/appointment.repo';
import { getActiveHolds, getActiveHoldIntervals } from '../infrastructure/queue.cache';
import { generateAvailableSlots, type AvailableSlot } from '../domain/slot-generator';
import { resolveEffectiveDuration } from '../domain/duration-resolver';
import { formatWorkingWindows } from '../domain/schedule-formatter';
import { getCatalogItems, getPractitionerOverrides } from '@/modules/catalog/service';
import { getClinicToday, getClinicNowMinutes } from '@/lib/timezone';
import { getDoctorCustomizationsFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';

const GetSlotsInputSchema = z
  .object({
    practitionerId: z.string().min(1).max(140),
    catalogItemId: z.string().min(1).max(140).optional(),
    appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    durationMinutes: z.number().int().positive().optional(),
    locale: z.string().optional(),
  })
  .refine((data) => data.appointmentDate || data.date, {
    message: 'Must provide either appointmentDate or date',
  });

export interface GetAvailableSlotsResult {
  slots: AvailableSlot[];
  durationMinutes: number;
  practitionerName: string;
  department?: string | null;
  workingWindows: WorkingWindow[];
  isDayOff: boolean;
  scheduleSummary: string;
}

export async function getAvailableSlots(rawInput: unknown): Promise<GetAvailableSlotsResult> {
  const input = GetSlotsInputSchema.parse(rawInput);
  const appointmentDate = input.appointmentDate || input.date!;

  // 1. Resolve duration
  let durationMinutes = input.durationMinutes || APPOINTMENTS_CONFIG.defaults.durationMinutes;

  if (input.catalogItemId) {
    const catalog = await getCatalogItems();
    const item = catalog.find(
      (i) => i.id === input.catalogItemId || i.item_code === input.catalogItemId
    );
    if (item) {
      let override;
      try {
        const overrides = await getPractitionerOverrides(input.practitionerId);
        override = overrides.find((o) => o.item_id === item.id);
      } catch {
        // override fetch failure = no override
      }
      const effectiveDuration = resolveEffectiveDuration(item, override, undefined);
      durationMinutes = effectiveDuration.durationMinutes;
    }
  }

  // 2. Validate practitioner + schedule
  const practitioner = await getPractitioner(input.practitionerId);
  const workingWindows = await getPractitionerDaySchedule(practitioner, appointmentDate);
  const isDayOff = workingWindows.length === 0;
  const scheduleSummary = formatWorkingWindows(workingWindows, input.locale || 'en');

  if (isDayOff) {
    return {
      slots: [],
      durationMinutes,
      practitionerName: practitioner.practitioner_name || practitioner.name,
      department: practitioner.department,
      workingWindows: [],
      isDayOff: true,
      scheduleSummary,
    };
  }

  // 3. Gather booked intervals + active holds + doctor customization (for doctor buffer)
  const [customizationsMap, bookedIntervals, activeHolds, activeHoldIntervals] = await Promise.all([
    getDoctorCustomizationsFromCache(),
    getBookedIntervals(input.practitionerId, appointmentDate),
    getActiveHolds(input.practitionerId, appointmentDate),
    getActiveHoldIntervals(input.practitionerId, appointmentDate),
  ]);

  const doctorCustomization = customizationsMap[input.practitionerId];
  const doctorBufferMinutes = doctorCustomization?.buffer_minutes ?? 0;

  // For today: pass current time in Cairo to skip past slots
  const isToday = appointmentDate === getClinicToday();
  const nowMinutes = isToday ? getClinicNowMinutes() : undefined;

  const slots = generateAvailableSlots(
    workingWindows,
    durationMinutes,
    bookedIntervals,
    activeHolds,
    nowMinutes,
    {
      heldIntervals: activeHoldIntervals,
      bufferMinutes: doctorBufferMinutes,
      rasterMinutes: 15,
      leadTimeMinutes: 30,
    }
  );

  return {
    slots,
    durationMinutes,
    practitionerName: practitioner.practitioner_name || practitioner.name,
    department: practitioner.department,
    workingWindows,
    isDayOff: false,
    scheduleSummary,
  };
}
