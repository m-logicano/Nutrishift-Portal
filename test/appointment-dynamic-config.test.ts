import { describe, it, expect } from 'vitest';
import { APPOINTMENTS_CONFIG } from '../src/config/appointments';
import { QUEUE_CONFIG } from '../src/config/queue';
import {
  TERMINAL_STATUSES,
  UNATTENDED_STATUSES,
  ACTIVE_STATUSES,
  NO_SHOW_ELIGIBLE_STATUSES,
  type AppointmentStatus,
} from '../src/modules/appointments/domain/appointment.types';
import {
  AppointmentsConfigSchema,
  QueueConfigSchema,
} from '../specs/013-dynamic-clinic-appointment-settings/contracts/dynamic-settings.contract';
import { QueueTimingSettingsSchema, ClinicDefaultsSchema } from '@/modules/admin/clinic-settings';

describe('Appointments & Queue Dynamic Configuration', () => {
  describe('APPOINTMENTS_CONFIG Schema & Values', () => {
    it('validates strictly against AppointmentsConfigSchema', () => {
      const result = AppointmentsConfigSchema.safeParse(APPOINTMENTS_CONFIG);
      expect(result.success).toBe(true);
    });

    it('defines positive pagination thresholds', () => {
      expect(APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize).toBeGreaterThan(0);
      expect(APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize).toBeGreaterThan(0);
      expect(APPOINTMENTS_CONFIG.pagination.maxPageSize).toBeGreaterThanOrEqual(
        APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize
      );
    });

    it('defines cache revalidation parameters', () => {
      expect(APPOINTMENTS_CONFIG.cache.deskRevalidateSeconds).toBe(30);
      expect(APPOINTMENTS_CONFIG.cache.tag).toBe('doctype-appointment');
    });

    it('defines standard fallback domain values and Arabic labels', () => {
      expect(APPOINTMENTS_CONFIG.defaults.durationMinutes).toBe(30);
      expect(APPOINTMENTS_CONFIG.defaults.currency).toBe('EGP');
      expect(APPOINTMENTS_CONFIG.fallbacks.practitionerNameAr).toBe('طبيب استشاري');
      expect(APPOINTMENTS_CONFIG.fallbacks.patientSalutationAr).toBe('عزيزي العميل');
    });
  });

  describe('QUEUE_CONFIG Schema & Values', () => {
    it('validates strictly against QueueConfigSchema', () => {
      const result = QueueConfigSchema.safeParse(QUEUE_CONFIG);
      expect(result.success).toBe(true);
    });

    it('defines Redis TTLs for slot reservation, queue state, and alerts', () => {
      expect(QUEUE_CONFIG.redisTtl.slotHoldSeconds).toBe(90);
      expect(QUEUE_CONFIG.redisTtl.queueStateSeconds).toBe(60);
      expect(QUEUE_CONFIG.redisTtl.doctorDelaySeconds).toBe(300);
      expect(QUEUE_CONFIG.redisTtl.alertDedupSeconds).toBe(21600);
    });

    it('defines a valid unranked tie-breaker index', () => {
      expect(QUEUE_CONFIG.sorting.unrankedTieBreakerIndex).toBe(9999);
    });

    it('defines Redis key prefixes', () => {
      expect(QUEUE_CONFIG.keyPrefixes.slotHold).toBe('slot-hold');
      expect(QUEUE_CONFIG.keyPrefixes.bookingSeq).toBe('booking-seq');
      expect(QUEUE_CONFIG.keyPrefixes.queueState).toBe('queue-state');
      expect(QUEUE_CONFIG.keyPrefixes.doctorDelay).toBe('doctor-delay');
      expect(QUEUE_CONFIG.keyPrefixes.alertDedup).toBe('alert-dedup');
    });
  });

  describe('Domain Status Group Invariants', () => {
    it('ensures TERMINAL_STATUSES contains Closed and Cancelled', () => {
      expect(TERMINAL_STATUSES).toContain('Closed');
      expect(TERMINAL_STATUSES).toContain('Cancelled');
      expect(TERMINAL_STATUSES).not.toContain('Scheduled');
      expect(TERMINAL_STATUSES).not.toContain('Checked In');
    });

    it('ensures UNATTENDED_STATUSES contains Scheduled and Open', () => {
      expect(UNATTENDED_STATUSES).toContain('Scheduled');
      expect(UNATTENDED_STATUSES).toContain('Open');
      expect(UNATTENDED_STATUSES).not.toContain('Closed');
    });

    it('ensures mutually exclusive active and terminal statuses', () => {
      for (const status of ACTIVE_STATUSES) {
        expect(TERMINAL_STATUSES).not.toContain(status as AppointmentStatus);
      }
    });

    it('validates NO_SHOW_ELIGIBLE_STATUSES does not include terminal statuses', () => {
      for (const status of NO_SHOW_ELIGIBLE_STATUSES) {
        expect(TERMINAL_STATUSES).not.toContain(status as AppointmentStatus);
      }
    });
  });

  describe('Dynamic Queue & Sorting Invariants', () => {
    it('correctly uses unrankedTieBreakerIndex to order unranked appointments after ranked ones', () => {
      const records = [
        { name: 'APPT-001', appointment_time: '10:00', position_in_queue: null },
        { name: 'APPT-002', appointment_time: '10:00', position_in_queue: 1 },
        { name: 'APPT-003', appointment_time: '10:00', position_in_queue: 2 },
      ];

      const sorted = [...records].sort((a, b) => {
        const timeCompare = (a.appointment_time || '').localeCompare(b.appointment_time || '');
        if (timeCompare !== 0) return timeCompare;
        const posA = a.position_in_queue ?? QUEUE_CONFIG.sorting.unrankedTieBreakerIndex;
        const posB = b.position_in_queue ?? QUEUE_CONFIG.sorting.unrankedTieBreakerIndex;
        return posA - posB;
      });

      expect(sorted[0].name).toBe('APPT-002');
      expect(sorted[1].name).toBe('APPT-003');
      expect(sorted[2].name).toBe('APPT-001');
    });

    it('clamps custom desk page size to configured maxPageSize', () => {
      const customLimit = 1000;
      const effectiveSize = Math.min(
        customLimit || APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize,
        APPOINTMENTS_CONFIG.pagination.maxPageSize
      );
      expect(effectiveSize).toBe(APPOINTMENTS_CONFIG.pagination.maxPageSize);
      expect(effectiveSize).toBe(500);
    });

    it('falls back to defaultDeskPageSize when no limit is provided', () => {
      const customLimit = undefined;
      const effectiveSize = Math.min(
        customLimit || APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize,
        APPOINTMENTS_CONFIG.pagination.maxPageSize
      );
      expect(effectiveSize).toBe(APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize);
      expect(effectiveSize).toBe(100);
    });
  });

  describe('QueueTimingSettingsSchema Validation & Defaults', () => {
    it('populates defaults accurately when provided empty input', () => {
      const parsed = QueueTimingSettingsSchema.parse({});
      expect(parsed.projectionWindowRank).toBe(4);
      expect(parsed.delayThresholdMinutes).toBe(10);
      expect(parsed.turnaroundBufferMinutes).toBe(2);
      expect(parsed.enableAdaptivePacing).toBe(true);
      expect(parsed.minCompletedSamplesForPacing).toBe(2);
      expect(parsed.maxPacingDurationMinutes).toBe(90);
      expect(parsed.minPacingDurationMinutes).toBe(5);
    });

    it('integrates seamlessly as part of ClinicDefaultsSchema', () => {
      const clinicDefaults = ClinicDefaultsSchema.parse({});
      expect(clinicDefaults.queueTimingSettings).toBeDefined();
      expect(clinicDefaults.queueTimingSettings.projectionWindowRank).toBe(4);
      expect(clinicDefaults.queueTimingSettings.delayThresholdMinutes).toBe(10);
      expect(clinicDefaults.queueTimingSettings.turnaroundBufferMinutes).toBe(2);
      expect(clinicDefaults.queueTimingSettings.enableAdaptivePacing).toBe(true);
    });

    it('validates custom valid timing parameters', () => {
      const custom = {
        projectionWindowRank: 6,
        delayThresholdMinutes: 15,
        turnaroundBufferMinutes: 5,
        enableAdaptivePacing: false,
        minCompletedSamplesForPacing: 3,
        maxPacingDurationMinutes: 120,
        minPacingDurationMinutes: 10,
      };
      const parsed = QueueTimingSettingsSchema.parse(custom);
      expect(parsed).toEqual(custom);
    });

    it('rejects out-of-bounds parameters', () => {
      expect(() => QueueTimingSettingsSchema.parse({ projectionWindowRank: 0 })).toThrow();
      expect(() => QueueTimingSettingsSchema.parse({ projectionWindowRank: 25 })).toThrow();
      expect(() => QueueTimingSettingsSchema.parse({ delayThresholdMinutes: 0 })).toThrow();
      expect(() => QueueTimingSettingsSchema.parse({ delayThresholdMinutes: 150 })).toThrow();
      expect(() => QueueTimingSettingsSchema.parse({ turnaroundBufferMinutes: -1 })).toThrow();
      expect(() => QueueTimingSettingsSchema.parse({ turnaroundBufferMinutes: 45 })).toThrow();
      expect(() => QueueTimingSettingsSchema.parse({ minCompletedSamplesForPacing: 0 })).toThrow();
      expect(() => QueueTimingSettingsSchema.parse({ minCompletedSamplesForPacing: 15 })).toThrow();
      expect(() => QueueTimingSettingsSchema.parse({ minPacingDurationMinutes: 2 })).toThrow();
      expect(() => QueueTimingSettingsSchema.parse({ maxPacingDurationMinutes: 200 })).toThrow();
    });
  });
});
