import 'server-only';

import { z } from 'zod';
import { getPractitioner } from '../infrastructure/practitioner.repo';
import { getPractitionerDaySchedule, type WorkingWindow } from '../infrastructure/schedule.repo';
import { getBookedIntervals } from '../infrastructure/appointment.repo';
import { getActiveHolds, getActiveHoldIntervals } from '../infrastructure/queue.cache';
import { generateAvailableSlots, type AvailableSlot } from '../domain/slot-generator';
import { formatWorkingWindows } from '../domain/schedule-formatter';
import { isArabicLocale } from '@/lib/formatters/time';
import { getCatalogItems } from '@/modules/catalog/service';
import { getClinicToday, getClinicNowMinutes } from '@/lib/timezone';
import { getDoctorCustomizationsFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { resolveDoctorCustomization } from '@/modules/catalog/domain/practitioner-customization-resolver';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { APPOINTMENTS_CONFIG, BOOKING_CHANNELS } from '@/config/appointments';

const GetSlotsInputSchema = z
  .object({
    practitionerId: z.string().min(1).max(140),
    catalogItemId: z.string().min(1).max(140).optional(),
    appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    durationMinutes: z.number().int().positive().optional(),
    locale: z.string().optional(),
    bookingChannel: z.enum(BOOKING_CHANNELS).default('public'),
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
  totalSlots: number;
  availableSlotsCount: number;
}

export async function getAvailableSlots(rawInput: unknown): Promise<GetAvailableSlotsResult> {
  const input = GetSlotsInputSchema.parse(rawInput);
  const appointmentDate = input.appointmentDate || input.date!;

  // 1. Resolve duration & doctor customizations
  const [customizationsMap, catalog, defaults] = await Promise.all([
    getDoctorCustomizationsFromCache(),
    input.catalogItemId ? getCatalogItems() : Promise.resolve([]),
    getClinicDefaults(),
  ]);

  const doctorCustomization = resolveDoctorCustomization(
    customizationsMap,
    input.practitionerId,
    defaults.activePractitioners
  );
  const doctorBufferMinutes = doctorCustomization?.buffer_minutes ?? 0;

  let durationMinutes = input.durationMinutes || APPOINTMENTS_CONFIG.defaults.durationMinutes;

  if (input.catalogItemId) {
    const item = catalog.find(
      (i) => i.id === input.catalogItemId || i.item_code === input.catalogItemId
    );
    if (item) {
      const override =
        doctorCustomization?.service_overrides?.[item.id] ||
        (item.item_code ? doctorCustomization?.service_overrides?.[item.item_code] : undefined);

      if (override?.custom_duration_minutes !== undefined) {
        durationMinutes = override.custom_duration_minutes;
      } else {
        durationMinutes = item.duration_minutes || APPOINTMENTS_CONFIG.defaults.durationMinutes;
      }
    }
  }

  // 2. Validate practitioner + schedule
  const practitioner = await getPractitioner(input.practitionerId);
  const workingWindows = await getPractitionerDaySchedule(practitioner, appointmentDate);
  const isDayOff = workingWindows.length === 0;
  const activeLocale = isArabicLocale(input.locale) ? 'ar' : 'en';
  const scheduleSummary = formatWorkingWindows(workingWindows, activeLocale);

  if (isDayOff) {
    return {
      slots: [],
      durationMinutes,
      practitionerName: practitioner.practitioner_name || practitioner.name,
      department: practitioner.department,
      workingWindows: [],
      isDayOff: true,
      scheduleSummary,
      totalSlots: 0,
      availableSlotsCount: 0,
    };
  }

  // 3. Gather booked intervals + active holds + doctor breaks
  const { rosterCacheRepo } = await import('@/modules/roster/infrastructure/roster-cache.repo');

  const [bookedIntervals, activeHolds, activeHoldIntervals, rawBreaks] = await Promise.all([
    getBookedIntervals(input.practitionerId, appointmentDate),
    getActiveHolds(input.practitionerId, appointmentDate),
    getActiveHoldIntervals(input.practitionerId, appointmentDate),
    rosterCacheRepo.getDoctorBreaks(input.practitionerId),
  ]);

  const dayOfWeekIndex = new Date(`${appointmentDate}T00:00:00Z`).getUTCDay();
  const applicableBreaks = rawBreaks.filter((b) => {
    if (b.date && b.date === appointmentDate) return true;
    if (b.everyDay) return true;
    if (b.weeklyDays && b.weeklyDays.includes(dayOfWeekIndex)) return true;
    return false;
  });

  // For today: pass current time in Cairo to skip past slots
  const isToday = appointmentDate === getClinicToday();
  const nowMinutes = isToday ? getClinicNowMinutes() : undefined;
  const leadTimeMinutes = defaults.bookingPolicies.leadTimeMinutesByChannel[input.bookingChannel];

  const slots = generateAvailableSlots(
    workingWindows,
    durationMinutes,
    bookedIntervals,
    activeHolds,
    nowMinutes,
    {
      heldIntervals: activeHoldIntervals,
      bufferMinutes: doctorBufferMinutes,
      rasterMinutes: durationMinutes,
      leadTimeMinutes,
      locale: activeLocale,
      breaks: applicableBreaks,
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
    totalSlots: slots.length,
    availableSlotsCount: slots.filter((s) => s.isAvailable).length,
  };
}
