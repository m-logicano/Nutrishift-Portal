/**
 * Redis Roster Cache & Persistence Repository
 * Location: src/modules/roster/infrastructure/roster-cache.repo.ts
 *
 * Implements high-speed sub-15ms caching and retrieval for:
 * - Practitioner monthly availability calendars
 * - Doctor break times (recurring & date-specific)
 * - Daily delay permissions
 */

import { redis } from '@/lib/redis/client';
import {
  StaffWeeklyScheduleSchema,
  type DoctorBreak,
  type DelayPermission,
  type StaffWeeklySchedule,
} from '../domain/roster.types';
import { erpNextRoster } from './erpnext-roster.adapter';
import {
  normalizePractitionerSlug,
  resolveStaffFromPractitioner,
} from '../domain/practitioner-staff-mapper';

const BREAKS_KEY_PREFIX = 'roster:breaks:';
const PRACTITIONER_CAL_PREFIX = 'roster:practitioner:';
const STAFF_CAL_PREFIX = 'roster:staff:';
const DELAY_KEY_PREFIX = 'roster:delay:';
const SCHEDULE_KEY_PREFIX = 'roster:schedule:';
const PRACTITIONER_SCHEDULE_PREFIX = 'roster:schedule:practitioner:';

export class RosterCacheRepo {
  // ----------------------------------------------------
  // Doctor Break Times Persistence
  // ----------------------------------------------------

  async getDoctorBreaks(practitionerId: string): Promise<DoctorBreak[]> {
    try {
      const raw = await redis.get(`${BREAKS_KEY_PREFIX}${practitionerId}`);
      if (!raw) return [];
      return JSON.parse(raw) as DoctorBreak[];
    } catch (err) {
      console.warn(`[RosterCacheRepo] Error reading breaks for ${practitionerId}:`, err);
      return [];
    }
  }

  async saveDoctorBreak(practitionerId: string, breakItem: DoctorBreak): Promise<void> {
    try {
      const existing = await this.getDoctorBreaks(practitionerId);
      const filtered = existing.filter((b) => b.id !== breakItem.id);
      filtered.push(breakItem);
      await redis.set(`${BREAKS_KEY_PREFIX}${practitionerId}`, JSON.stringify(filtered));
      await this.invalidatePractitionerCalendarCache(practitionerId);
    } catch (err) {
      console.error(`[RosterCacheRepo] Error saving break for ${practitionerId}:`, err);
      throw err;
    }
  }

  async deleteDoctorBreak(practitionerId: string, breakId: string): Promise<void> {
    try {
      const existing = await this.getDoctorBreaks(practitionerId);
      const filtered = existing.filter((b) => b.id !== breakId);
      await redis.set(`${BREAKS_KEY_PREFIX}${practitionerId}`, JSON.stringify(filtered));
      await this.invalidatePractitionerCalendarCache(practitionerId);
    } catch (err) {
      console.error(`[RosterCacheRepo] Error deleting break ${breakId}:`, err);
      throw err;
    }
  }

  // ----------------------------------------------------
  // Weekly Working Schedule Persistence
  // ----------------------------------------------------

  private parseSchedulePayload(raw: string): StaffWeeklySchedule | null {
    const parsed = StaffWeeklyScheduleSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  }

  async getStaffSchedule(userId: string): Promise<StaffWeeklySchedule | null> {
    try {
      const raw = await redis.get(`${SCHEDULE_KEY_PREFIX}${userId}`);
      if (raw) {
        const parsed = this.parseSchedulePayload(raw);
        if (parsed) return parsed;
      }
    } catch (err) {
      console.warn(`[RosterCacheRepo] Error reading schedule for ${userId}:`, err);
    }

    // Durable fallback to ERPNext Note if Redis missed or was flushed
    const fromErp = await erpNextRoster.getSchedulePolicyNoteByUserId(userId);
    if (fromErp) {
      await this.saveStaffSchedule(fromErp).catch((cacheErr) => {
        console.warn(`[RosterCacheRepo] Failed warming Redis schedule cache for ${userId}:`, cacheErr);
      });
      return fromErp;
    }
    return null;
  }

  async getStaffScheduleByPractitioner(practitionerId: string): Promise<StaffWeeklySchedule | null> {
    try {
      const slug = normalizePractitionerSlug(practitionerId);
      if (slug) {
        const raw = await redis.get(`${PRACTITIONER_SCHEDULE_PREFIX}${slug}`);
        if (raw) {
          const parsed = this.parseSchedulePayload(raw);
          if (parsed) return parsed;
        }
      }

      // Fallback: check static map first, then resolve live via ERPNext Healthcare Practitioners
      const staffEmail = resolveStaffFromPractitioner(practitionerId);
      if (staffEmail) {
        const byEmail = await this.getStaffSchedule(staffEmail);
        if (byEmail) return byEmail;
      }

      const { erpnextUserAdminGateway } = await import(
        '@/modules/auth/infrastructure/erpnext-user-admin.gateway'
      );
      const livePractitioners = await erpnextUserAdminGateway.listHealthcarePractitioners();
      const liveStaff = livePractitioners
        .filter((p): p is typeof p & { userId: string } => Boolean(p.userId))
        .map((p) => ({ userId: p.userId, practitionerId: p.name }));
      const resolvedEmail = resolveStaffFromPractitioner(practitionerId, liveStaff);
      if (resolvedEmail) {
        const byResolved = await this.getStaffSchedule(resolvedEmail);
        if (byResolved) return byResolved;
      }
    } catch (err) {
      console.warn(`[RosterCacheRepo] Error reading schedule for practitioner ${practitionerId}:`, err);
    }

    // Durable fallback by practitionerId Note if Redis and static/live email keys missed
    const fromErpPrac = await erpNextRoster.getSchedulePolicyNoteByPractitionerId(practitionerId);
    if (fromErpPrac) {
      await this.saveStaffSchedule(fromErpPrac).catch((cacheErr) => {
        console.warn(`[RosterCacheRepo] Failed warming Redis practitioner schedule cache:`, cacheErr);
      });
      return fromErpPrac;
    }

    return null;
  }

  async getAllStaffSchedules(userIds: string[]): Promise<Record<string, StaffWeeklySchedule>> {
    if (!userIds || userIds.length === 0) return {};
    try {
      const keys = userIds.map((id) => `${SCHEDULE_KEY_PREFIX}${id}`);
      const results = await redis.mget(...keys);

      const map: Record<string, StaffWeeklySchedule> = {};
      results.forEach((raw, idx) => {
        const userId = userIds[idx];
        if (raw && userId) {
          try {
            const parsed = this.parseSchedulePayload(raw);
            if (parsed) {
              map[userId] = parsed;
            }
          } catch {
            // Ignore malformed individual JSON
          }
        }
      });
      return map;
    } catch (err) {
      console.warn(`[RosterCacheRepo] Error batch-reading schedules:`, err);
      return {};
    }
  }

  async saveStaffSchedule(schedule: StaffWeeklySchedule): Promise<void> {
    try {
      await redis.set(`${SCHEDULE_KEY_PREFIX}${schedule.userId}`, JSON.stringify(schedule));

      if (schedule.practitionerId) {
        const slug = normalizePractitionerSlug(schedule.practitionerId);
        if (slug) {
          await redis.set(`${PRACTITIONER_SCHEDULE_PREFIX}${slug}`, JSON.stringify(schedule));
        }
        await this.invalidatePractitionerCalendarCache(schedule.practitionerId);
      }
      await this.invalidateStaffCalendarCache(schedule.userId);
    } catch (err) {
      console.error(`[RosterCacheRepo] Error saving schedule for ${schedule.userId}:`, err);
      throw err;
    }
  }

  // ----------------------------------------------------
  // Delay Permission Caching
  // ----------------------------------------------------

  async setDelayPermission(permission: DelayPermission): Promise<void> {
    try {
      const key = `${DELAY_KEY_PREFIX}${permission.employeeId}:${permission.date}`;
      await redis.set(key, JSON.stringify(permission), 'EX', 86400 * 3); // 3 days TTL
    } catch (err) {
      console.warn(`[RosterCacheRepo] Error caching delay permission:`, err);
    }
  }

  async getDelayPermission(staffId: string, isoDate: string): Promise<DelayPermission | null> {
    try {
      const raw = await redis.get(`${DELAY_KEY_PREFIX}${staffId}:${isoDate}`);
      if (!raw) return null;
      return JSON.parse(raw) as DelayPermission;
    } catch {
      return null;
    }
  }

  // ----------------------------------------------------
  // Monthly Calendar Invalidation
  // ----------------------------------------------------

  async invalidatePractitionerCalendarCache(practitionerId: string): Promise<void> {
    try {
      const keys = await redis.keys(`${PRACTITIONER_CAL_PREFIX}${practitionerId}:*`);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (err) {
      console.warn(`[RosterCacheRepo] Cache invalidation error for ${practitionerId}:`, err);
    }
  }

  async invalidateStaffCalendarCache(staffId: string): Promise<void> {
    try {
      const keys = await redis.keys(`${STAFF_CAL_PREFIX}${staffId}:*`);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (err) {
      console.warn(`[RosterCacheRepo] Cache invalidation error for ${staffId}:`, err);
    }
  }
}

export const rosterCacheRepo = new RosterCacheRepo();
