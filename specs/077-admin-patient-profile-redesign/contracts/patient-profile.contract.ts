/**
 * Interface Contracts: Admin Full Patient Profile Redesign (Spec 077)
 *
 * Defines the strict TypeScript contracts for:
 * 1. Pure patient profile metrics derivation (`src/lib/patients/patient-profile-metrics.ts`)
 * 2. Centralized config (`src/config/patient-profile.ts`)
 * 3. Bilingual copy contract (`src/copy/patient-profile.{en,ar}.ts`)
 * 4. Reusable presentation component props (`src/components/admin/patients/*`)
 */

import type { AppointmentDoc, PatientDoc } from '@/lib/erpnext/types';

// ============================================================================
// 1. Derived Metrics Contracts
// ============================================================================

export type SubscriptionExpiryState =
  | 'free'
  | 'active'
  | 'expiring_soon'
  | 'expired'
  | 'no_expiry';

export interface SubscriptionExpirySnapshot {
  readonly tier: string;
  readonly state: SubscriptionExpiryState;
  readonly expiresAt: string | null;
  readonly daysRemaining: number | null;
  readonly isExpiringSoon: boolean;
  readonly isExpired: boolean;
}

export interface NextAppointmentSnapshot {
  readonly id: string;
  readonly date: string;
  readonly time: string | null;
  readonly practitionerName: string | null;
  readonly appointmentType: string | null;
  readonly status: string;
}

export interface PatientVisitKpiSummary {
  readonly totalVisits: number;
  readonly completedVisits: number;
  readonly upcomingVisits: number;
  readonly cancelledOrNoShowVisits: number;
  readonly nextAppointment: NextAppointmentSnapshot | null;
  readonly lastCompletedDate: string | null;
}

export interface PatientClinicalFlags {
  readonly hasAllergies: boolean;
  readonly allergiesText: string | null;
  readonly hasMedicalHistory: boolean;
  readonly medicalHistoryText: string | null;
  readonly hasInsurance: boolean;
  readonly hasFamilyLinkage: boolean;
}

export interface PatientProfileMetricsService {
  computePatientAge(dob: string | null | undefined, referenceDate?: Date): number | null;
  computeSubscriptionExpirySnapshot(
    tier: string | null | undefined,
    expiresAt: string | null | undefined,
    referenceDate?: Date
  ): SubscriptionExpirySnapshot;
  computeVisitKpis(
    appointments: readonly AppointmentDoc[],
    referenceDate?: Date
  ): PatientVisitKpiSummary;
  computeClinicalFlags(profile: PatientDoc): PatientClinicalFlags;
}

// ============================================================================
// 2. Configuration Contract
// ============================================================================

export interface PatientProfileConfigContract {
  readonly clipboardFeedbackMs: number;
  readonly ageBounds: {
    readonly minYears: number;
    readonly maxYears: number;
  };
  readonly subscription: {
    readonly expiringSoonThresholdDays: number;
    readonly freeTierKey: 'free';
  };
  readonly appointmentStatusBuckets: {
    readonly completed: readonly string[];
    readonly upcoming: readonly string[];
    readonly cancelledOrNoShow: readonly string[];
  };
  readonly routes: {
    readonly patientsDirectory: string;
    readonly bookAppointment: string;
    readonly uploadDocument: string;
  };
}

// ============================================================================
// 3. Component Props Contracts
// ============================================================================

export interface PatientProfileHeaderActionsProps {
  readonly patientId: string;
  readonly patientName: string;
  readonly mobile: string | null | undefined;
  readonly tier: string;
  readonly staffRole?: string;
}

export interface PatientOverviewKpiStripProps {
  readonly profile: PatientDoc;
  readonly visitKpis: PatientVisitKpiSummary;
  readonly subscriptionSnapshot: SubscriptionExpirySnapshot;
  readonly clinicalFlags: PatientClinicalFlags;
}

export interface PatientFullDossierCardsProps {
  readonly profile: PatientDoc;
  readonly age: number | null;
  readonly subscriptionSnapshot: SubscriptionExpirySnapshot;
  readonly clinicalFlags: PatientClinicalFlags;
}
