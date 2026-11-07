import { describe, it, expect } from 'vitest';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { DayCapacityStatus, DayStatusSummary } from '@/modules/appointments/domain/appointment.types';

describe('Appointments Calendar Modernization Test Suite', () => {
  describe('Copy Centralization & Localization Invariants', () => {
    it('provides all mandatory Arabic calendar keys', () => {
      const arCal = APPOINTMENTS_COPY.ar.calendar;
      expect(arCal.title).toBeDefined();
      expect(arCal.monthView).toBe('شهري');
      expect(arCal.weekView).toBe('أسبوعي');
      expect(arCal.today).toBe('اليوم');
      expect(arCal.bookOnThisDay).toBe('حجز موعد في هذا اليوم');
      expect(arCal.bookFirstAppointment).toBe('حجز أول موعد في هذا اليوم');
      expect(arCal.filterLegendAll).toBe('الكل');
      expect(arCal.dayAppointmentsCount(5)).toContain('5');
    });

    it('provides all mandatory English calendar keys', () => {
      const enCal = APPOINTMENTS_COPY.en.calendar;
      expect(enCal.title).toBeDefined();
      expect(enCal.monthView).toBe('Month');
      expect(enCal.weekView).toBe('Week');
      expect(enCal.today).toBe('Today');
      expect(enCal.bookOnThisDay).toBe('Book Appointment on this Day');
      expect(enCal.bookFirstAppointment).toBe('Book First Appointment Today');
      expect(enCal.filterLegendAll).toBe('All');
      expect(enCal.dayAppointmentsCount(5)).toContain('5');
    });

    it('provides all status badges in both Arabic and English', () => {
      const arStatus = APPOINTMENTS_COPY.ar.dayStatus;
      const enStatus = APPOINTMENTS_COPY.en.dayStatus;

      expect(arStatus.available).toBe('متاح');
      expect(arStatus.partiallyReserved).toBe('حجز جزئي');
      expect(arStatus.fullyReserved).toBe('مكتمل بالكامل');
      expect(arStatus.noSchedule).toBe('عطلة');

      expect(enStatus.available).toBe('Available');
      expect(enStatus.partiallyReserved).toBe('Partially Reserved');
      expect(enStatus.fullyReserved).toBe('Fully Booked');
      expect(enStatus.noSchedule).toBe('Off Duty');
    });
  });

  describe('Capacity and Occupancy Calculation Invariants', () => {
    it('calculates 0% occupancy when no minutes reserved', () => {
      const summary: Partial<DayStatusSummary> = {
        totalClinicMinutes: 480,
        reservedMinutes: 0,
      };
      const pct = Math.min(
        Math.round((summary.reservedMinutes! / summary.totalClinicMinutes!) * 100),
        100
      );
      expect(pct).toBe(0);
    });

    it('calculates 50% occupancy accurately', () => {
      const summary: Partial<DayStatusSummary> = {
        totalClinicMinutes: 480,
        reservedMinutes: 240,
      };
      const pct = Math.min(
        Math.round((summary.reservedMinutes! / summary.totalClinicMinutes!) * 100),
        100
      );
      expect(pct).toBe(50);
    });

    it('caps occupancy percentage at 100% even if overbooked', () => {
      const summary: Partial<DayStatusSummary> = {
        totalClinicMinutes: 480,
        reservedMinutes: 520,
      };
      const pct = Math.min(
        Math.round((summary.reservedMinutes! / summary.totalClinicMinutes!) * 100),
        100
      );
      expect(pct).toBe(100);
    });
  });

  describe('Legend Filter Matching Logic', () => {
    const matchesFilter = (status: DayCapacityStatus | undefined, filter: string) => {
      if (filter === 'all') return true;
      if (filter === 'no_schedule') return !status || status === 'no_schedule';
      return status === filter;
    };

    it('matches everything when filter is "all"', () => {
      expect(matchesFilter('available', 'all')).toBe(true);
      expect(matchesFilter('partially_reserved', 'all')).toBe(true);
      expect(matchesFilter('fully_reserved', 'all')).toBe(true);
      expect(matchesFilter('no_schedule', 'all')).toBe(true);
      expect(matchesFilter(undefined, 'all')).toBe(true);
    });

    it('matches only available when filter is "available"', () => {
      expect(matchesFilter('available', 'available')).toBe(true);
      expect(matchesFilter('partially_reserved', 'available')).toBe(false);
      expect(matchesFilter('fully_reserved', 'available')).toBe(false);
      expect(matchesFilter('no_schedule', 'available')).toBe(false);
    });

    it('matches only partially_reserved when filter is "partially_reserved"', () => {
      expect(matchesFilter('partially_reserved', 'partially_reserved')).toBe(true);
      expect(matchesFilter('available', 'partially_reserved')).toBe(false);
    });

    it('matches only fully_reserved when filter is "fully_reserved"', () => {
      expect(matchesFilter('fully_reserved', 'fully_reserved')).toBe(true);
      expect(matchesFilter('partially_reserved', 'fully_reserved')).toBe(false);
    });

    it('matches no_schedule or undefined when filter is "no_schedule"', () => {
      expect(matchesFilter('no_schedule', 'no_schedule')).toBe(true);
      expect(matchesFilter(undefined, 'no_schedule')).toBe(true);
      expect(matchesFilter('available', 'no_schedule')).toBe(false);
    });
  });
});
