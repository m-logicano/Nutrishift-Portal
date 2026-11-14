/**
 * Referral Repository Contracts
 * Location: src/modules/referrals/domain/referral.repository.ts
 * Interface Segregation: split into Read, Write, and Directory repositories.
 */

import type {
  ClinicalReferral,
  FacilityRecord,
} from './referral.types';
import type { ReferralStatus, ReferralScope, UrgencyLevel } from './referral-enums';

export interface ReferralQueryFilters {
  status?: ReferralStatus;
  scope?: ReferralScope;
  urgency?: UrgencyLevel;
  searchQuery?: string;
  patientId?: string;
  practitionerId?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ReferralMetricsSummary {
  totalOutbound: number;
  totalInbound: number;
  pendingTriage: number;
  accepted: number;
  closedLoop: number;
  slaBreaches: number;
  averageTurnaroundHours: number;
}

export interface IReferralReadRepo {
  getById(id: string): Promise<ClinicalReferral | null>;
  getOutbound(filters?: ReferralQueryFilters): Promise<PaginatedResult<ClinicalReferral>>;
  getInbound(filters?: ReferralQueryFilters): Promise<PaginatedResult<ClinicalReferral>>;
  getByPatientId(patientId: string): Promise<ClinicalReferral[]>;
  getMetrics(): Promise<ReferralMetricsSummary>;
}

export interface IReferralWriteRepo {
  save(referral: ClinicalReferral): Promise<ClinicalReferral>;
  update(id: string, partial: Partial<ClinicalReferral>): Promise<ClinicalReferral>;
}

export interface IFacilitiesDirectoryRepo {
  list(filters?: { type?: string; scope?: string; isActive?: boolean }): Promise<FacilityRecord[]>;
  getFacilityById(id: string): Promise<FacilityRecord | null>;
  saveFacility(facility: FacilityRecord): Promise<FacilityRecord>;
}
