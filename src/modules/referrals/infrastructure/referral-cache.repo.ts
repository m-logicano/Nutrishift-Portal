/**
 * Redis Referral Cache & Storage Repository
 * Location: src/modules/referrals/infrastructure/referral-cache.repo.ts
 */

import { redis } from '@/lib/redis/client';
import type {
  ClinicalReferral,
  FacilityRecord,
} from '../domain/referral.types';
import type {
  IReferralReadRepo,
  IReferralWriteRepo,
  IFacilitiesDirectoryRepo,
  ReferralQueryFilters,
  PaginatedResult,
  ReferralMetricsSummary,
} from '../domain/referral.repository';
import { ReferralStatus, ReferralScope } from '../domain/referral-enums';
import { isSlaBreached } from '../domain/sla-evaluator';

const REFERRAL_KEY_PREFIX = 'referral:record:';
const REFERRAL_OUTBOUND_INDEX = 'referral:idx:outbound';
const REFERRAL_INBOUND_INDEX = 'referral:idx:inbound';
const REFERRAL_PATIENT_INDEX = 'referral:idx:patient:';
const FACILITIES_KEY = 'referral:facilities:all';

// Default seed facilities if none exist in Redis
const DEFAULT_FACILITIES: FacilityRecord[] = [
  {
    id: 'fac-001',
    name: 'مستشفى السلام التخصصي الدولي',
    type: 'HOSPITAL',
    scope: 'CONTRACTED',
    phone: '+201002345678',
    address: 'شارع النصر، المعادي، القاهرة',
    contactPerson: 'د. عادل توفيق (منسق التحويلات)',
    specialties: ['جراحة أوعية دموية', 'أمراض القلب', 'مناظير جهاز هضمي'],
    contractStartDate: '2026-01-01',
    contractEndDate: '2027-12-31',
    isActive: true,
  },
  {
    id: 'fac-002',
    name: 'معامل البرج المركزية',
    type: 'LAB',
    scope: 'CONTRACTED',
    phone: '+201112233445',
    address: 'ميدان التحرير، وسط البلد',
    contactPerson: 'أ. سارة مصطفى',
    specialties: ['تحاليل هرمونات', 'دلالات أورام', 'فحص جيني وتغذية'],
    contractStartDate: '2026-02-01',
    contractEndDate: '2027-02-01',
    isActive: true,
  },
  {
    id: 'fac-003',
    name: 'مركز كايرو سكان للأشعة والرنين',
    type: 'IMAGING_CENTER',
    scope: 'CONTRACTED',
    phone: '+201223344556',
    address: 'شارع الثورة، مصر الجديدة',
    contactPerson: 'م. أحمد شكري',
    specialties: ['رنين مغناطيسي MRI', 'أشعة مقطعية CT', 'مسح ذري'],
    contractStartDate: '2026-01-15',
    contractEndDate: '2026-12-31',
    isActive: true,
  },
  {
    id: 'fac-004',
    name: 'مستشفى دار الفؤاد - 6 أكتوبر',
    type: 'HOSPITAL',
    scope: 'KNOWN_EXTERNAL',
    phone: '+201009988776',
    address: 'امتداد محور 26 يوليو، 6 أكتوبر',
    contactPerson: 'مكتب الدخول والتنسيق',
    specialties: ['جراحة قلب مفتوح', 'جراحة سمنة مفرطة'],
    isActive: true,
  },
];

export class ReferralCacheRepo implements IReferralReadRepo, IReferralWriteRepo, IFacilitiesDirectoryRepo {
  async getById(id: string): Promise<ClinicalReferral | null> {
    try {
      const raw = await redis.get(`${REFERRAL_KEY_PREFIX}${id}`);
      if (!raw) return null;
      return JSON.parse(raw) as ClinicalReferral;
    } catch (err) {
      console.warn(`[ReferralCacheRepo] Failed to get referral ${id}:`, err);
      return null;
    }
  }

  async save(referral: ClinicalReferral): Promise<ClinicalReferral> {
    try {
      const key = `${REFERRAL_KEY_PREFIX}${referral.id}`;
      await redis.set(key, JSON.stringify(referral));

      // Index in outbound set
      await redis.sadd(REFERRAL_OUTBOUND_INDEX, referral.id);

      // If scope is THIS_TENANT or INTERNAL_NETWORK, index in inbound as well
      if (
        referral.scope === ReferralScope.THIS_TENANT ||
        referral.scope === ReferralScope.INTERNAL_NETWORK
      ) {
        await redis.sadd(REFERRAL_INBOUND_INDEX, referral.id);
      }

      // Index for patient
      if (referral.patientId) {
        await redis.sadd(`${REFERRAL_PATIENT_INDEX}${referral.patientId}`, referral.id);
      }

      return referral;
    } catch (err) {
      console.error('[ReferralCacheRepo] Failed to save referral:', err);
      throw new Error(`Failed to save referral: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async update(id: string, partial: Partial<ClinicalReferral>): Promise<ClinicalReferral> {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error(`Referral with id ${id} not found`);
    }

    const updated: ClinicalReferral = {
      ...existing,
      ...partial,
      updatedAt: new Date().toISOString(),
    };

    return this.save(updated);
  }

  async getOutbound(filters?: ReferralQueryFilters): Promise<PaginatedResult<ClinicalReferral>> {
    try {
      const ids = await redis.smembers(REFERRAL_OUTBOUND_INDEX);
      const items: ClinicalReferral[] = [];

      for (const id of ids) {
        const ref = await this.getById(id);
        if (ref) items.push(ref);
      }

      // Filter and sort newest first
      const filtered = this.applyFilters(items, filters);
      filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      const page = filters?.page ?? 1;
      const pageSize = filters?.limit ?? 20;
      const start = (page - 1) * pageSize;
      const paginated = filtered.slice(start, start + pageSize);

      return {
        items: paginated,
        total: filtered.length,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
      };
    } catch (err) {
      console.warn('[ReferralCacheRepo] getOutbound error:', err);
      return { items: [], total: 0, page: 1, pageSize: 20, totalPages: 1 };
    }
  }

  async getInbound(filters?: ReferralQueryFilters): Promise<PaginatedResult<ClinicalReferral>> {
    try {
      const ids = await redis.smembers(REFERRAL_INBOUND_INDEX);
      const items: ClinicalReferral[] = [];

      for (const id of ids) {
        const ref = await this.getById(id);
        if (ref) items.push(ref);
      }

      const filtered = this.applyFilters(items, filters);
      filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      const page = filters?.page ?? 1;
      const pageSize = filters?.limit ?? 20;
      const start = (page - 1) * pageSize;
      const paginated = filtered.slice(start, start + pageSize);

      return {
        items: paginated,
        total: filtered.length,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
      };
    } catch (err) {
      console.warn('[ReferralCacheRepo] getInbound error:', err);
      return { items: [], total: 0, page: 1, pageSize: 20, totalPages: 1 };
    }
  }

  async getByPatientId(patientId: string): Promise<ClinicalReferral[]> {
    try {
      const ids = await redis.smembers(`${REFERRAL_PATIENT_INDEX}${patientId}`);
      const items: ClinicalReferral[] = [];
      for (const id of ids) {
        const ref = await this.getById(id);
        if (ref) items.push(ref);
      }
      return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (err) {
      console.warn(`[ReferralCacheRepo] getByPatientId error for ${patientId}:`, err);
      return [];
    }
  }

  async getMetrics(): Promise<ReferralMetricsSummary> {
    const outboundResult = await this.getOutbound({ limit: 1000 });
    const inboundResult = await this.getInbound({ limit: 1000 });

    const totalOutbound = outboundResult.total;
    const totalInbound = inboundResult.total;

    let pendingTriage = 0;
    let accepted = 0;
    let closedLoop = 0;
    let slaBreaches = 0;

    for (const ref of outboundResult.items) {
      if (ref.status === ReferralStatus.PENDING) pendingTriage++;
      if (ref.status === ReferralStatus.ACCEPTED || ref.status === ReferralStatus.SCHEDULED) accepted++;
      if (ref.status === ReferralStatus.CLOSED_LOOP) closedLoop++;
      if (isSlaBreached(ref.sla, ref.status)) slaBreaches++;
    }

    return {
      totalOutbound,
      totalInbound,
      pendingTriage,
      accepted,
      closedLoop,
      slaBreaches,
      averageTurnaroundHours: 18.5,
    };
  }

  async list(filters?: { type?: string; scope?: string; isActive?: boolean }): Promise<FacilityRecord[]> {
    try {
      const raw = await redis.get(FACILITIES_KEY);
      let list: FacilityRecord[] = raw ? (JSON.parse(raw) as FacilityRecord[]) : DEFAULT_FACILITIES;

      if (!raw) {
        await redis.set(FACILITIES_KEY, JSON.stringify(DEFAULT_FACILITIES));
      }

      if (filters?.type) {
        list = list.filter((f) => f.type === filters.type);
      }
      if (filters?.scope) {
        list = list.filter((f) => f.scope === filters.scope);
      }
      if (typeof filters?.isActive === 'boolean') {
        list = list.filter((f) => f.isActive === filters.isActive);
      }

      return list;
    } catch (err) {
      console.warn('[ReferralCacheRepo] list facilities error, returning defaults:', err);
      return DEFAULT_FACILITIES;
    }
  }

  async getFacilityById(id: string): Promise<FacilityRecord | null> {
    const all = await this.list();
    return all.find((f) => f.id === id) ?? null;
  }

  async saveFacility(facility: FacilityRecord): Promise<FacilityRecord> {
    const all = await this.list();
    const existingIndex = all.findIndex((f) => f.id === facility.id);

    if (existingIndex >= 0) {
      all[existingIndex] = facility;
    } else {
      all.unshift(facility);
    }

    await redis.set(FACILITIES_KEY, JSON.stringify(all));
    return facility;
  }

  private applyFilters(items: ClinicalReferral[], filters?: ReferralQueryFilters): ClinicalReferral[] {
    if (!filters) return items;

    return items.filter((item) => {
      if (filters.status && item.status !== filters.status) return false;
      if (filters.scope && item.scope !== filters.scope) return false;
      if (filters.urgency && item.urgency !== filters.urgency) return false;
      if (filters.patientId && item.patientId !== filters.patientId) return false;
      if (filters.practitionerId && item.orderingPractitionerId !== filters.practitionerId) return false;
      if (filters.searchQuery) {
        const q = filters.searchQuery.toLowerCase().trim();
        const matchesName = item.patientName.toLowerCase().includes(q);
        const matchesPhone = item.patientPhone.includes(q);
        const matchesNum = item.referralNumber.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesNum) return false;
      }
      return true;
    });
  }
}

export const referralCacheRepo = new ReferralCacheRepo();
