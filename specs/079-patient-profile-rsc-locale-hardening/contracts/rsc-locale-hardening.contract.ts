/**
 * Interface Contracts: Patient Profile & Diagnostics RSC Serialization,
 * Dynamic Locale, and Fail-Loud Hardening (Spec 079)
 *
 * Defines strict TypeScript boundaries guaranteeing:
 * 1. Zero non-serializable functions cross any Server -> Client component boundary.
 * 2. Every patient profile and diagnostics view/component explicitly receives `locale: AdminUiLocale`
 *    (no hardcoded Arabic/RTL and no silent default fallback props).
 * 3. Subscription state is resolved exclusively from CustomerSubscriptionPort (Rule 14).
 */

import type {
  AppointmentDoc,
  ClinicalFile,
  PatientDoc,
  SalesInvoiceDoc,
  VitalSignsDoc,
} from '@/lib/erpnext/types';
import type { AuditEntry } from '@/lib/audit/logger';
import type { AppointmentAssessmentSummary } from '@/modules/assessments/domain/assessment.types';
import type {
  PatientClinicalFlags,
  PatientVisitKpiSummary,
  SubscriptionExpirySnapshot,
} from '@/lib/patients/patient-profile-metrics';
import type {
  InBodyAssessmentRecord,
  ServiceReportRecord,
  VerifyReportInput,
} from '@/modules/service-reports/domain/service-report.types';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import type { ServiceReportActionResponse } from '@/actions/service-reports';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';
import type { DiagnosticsCopy } from '@/copy/diagnostics.en';

// ============================================================================
// 1. Canonical Locale Resolution Contract
// ============================================================================

export type AdminUiLocale = 'ar' | 'en';
export type TextDirection = 'rtl' | 'ltr';
export type AdminIntlLocale = 'ar-EG' | 'en-US';

export interface AdminLocaleResolution {
  readonly locale: AdminUiLocale;
  readonly dir: TextDirection;
  readonly intlLocale: AdminIntlLocale;
}

/**
 * Server-only helper contract (`src/lib/i18n/server-locale.ts`).
 * Reads `LOCALE_CONFIG.cookieNames` from `next/headers` `cookies()`.
 */
export type ResolveAdminLocaleFn = () => Promise<AdminLocaleResolution>;

/**
 * Pure dictionary selector contracts (safe in both Server and Client modules).
 */
export type GetPatientProfileCopyFn = (locale: AdminUiLocale) => PatientProfileCopy;
export type GetDiagnosticsCopyFn = (locale: AdminUiLocale) => DiagnosticsCopy;

// ============================================================================
// 2. RSC-Safe Client Component Contracts (Zero `copy` Object Props)
// ============================================================================

/**
 * Client Component (`src/components/admin/patients/PatientProfileHeaderActions.tsx`).
 * Accepts ONLY serializable primitives — resolves copy internally via `getPatientProfileCopy(locale)`.
 */
export interface PatientIdCopyChipContractProps {
  readonly patientId: string;
  readonly locale: AdminUiLocale;
}

export interface PatientProfileHeaderActionsContractProps {
  readonly patientId: string;
  readonly patientName: string;
  readonly mobile: string | null | undefined;
  readonly tier: string;
  readonly staffRole?: string;
  readonly locale: AdminUiLocale;
}

/**
 * Client Component (`src/components/admin/patients/PatientProfileNav.tsx`).
 */
export interface PatientProfileNavContractProps {
  readonly patientId: string;
  readonly locale: AdminUiLocale;
}

/**
 * Client Component (`src/components/admin/patients/PatientAppointmentsList.tsx`).
 */
export interface PatientAppointmentsListContractProps {
  readonly appointments: readonly AppointmentDoc[];
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
  readonly patientName?: string;
  readonly patientPhone?: string;
  readonly summariesByAppointment?: Readonly<Record<string, AppointmentAssessmentSummary>>;
}

/**
 * Client Component (`src/components/admin/patients/PatientInBodyQuickCapture.tsx`).
 * Replaces non-serializable `copy?: DiagnosticsCopy` with serializable `locale: AdminUiLocale`.
 */
export interface PatientInBodyQuickCaptureContractProps {
  readonly patientId: string;
  readonly locale: AdminUiLocale;
  readonly serviceCode?: string;
}

/**
 * Client Component (`src/components/diagnostics/DocumentExtractionReview.tsx`).
 * Replaces non-serializable `copy: DocumentExtractionReviewCopy` with serializable `locale: AdminUiLocale`.
 * Only explicit Next.js Server Action handlers (`"use server"`) are passed as functions.
 */
export interface DocumentExtractionReviewContractProps {
  readonly report: ServiceReportRecord;
  readonly templateMeta: {
    readonly templateId: string;
    readonly nameAr: string;
    readonly nameEn: string;
  };
  readonly fields: readonly ServiceReportFieldDef[];
  readonly documentProxyUrl: string | null;
  readonly locale: AdminUiLocale;
  readonly onVerifyAndSync: (input: VerifyReportInput) => Promise<ServiceReportActionResponse>;
  readonly onAmend: (input: VerifyReportInput) => Promise<ServiceReportActionResponse>;
  readonly onRetrySyncTarget: (input: {
    reportId: string;
    targetId: string;
  }) => Promise<ServiceReportActionResponse>;
  readonly onReplaceDocument: (formData: FormData) => Promise<ServiceReportActionResponse>;
}

// ============================================================================
// 3. Server Presentation Component Contracts (Explicit `locale`, No Defaults)
// ============================================================================

export interface PatientOverviewKpiStripContractProps {
  readonly profile: PatientDoc;
  readonly visitKpis: PatientVisitKpiSummary;
  readonly subscriptionSnapshot: SubscriptionExpirySnapshot;
  readonly clinicalFlags: PatientClinicalFlags;
  readonly locale: AdminUiLocale;
}

export interface PatientFullDossierCardsContractProps {
  readonly profile: PatientDoc;
  readonly age: number | null;
  readonly subscriptionSnapshot: SubscriptionExpirySnapshot;
  readonly clinicalFlags: PatientClinicalFlags;
  readonly locale: AdminUiLocale;
  readonly layout?: 'stack' | 'grid';
}

export interface PatientDocumentsGridContractProps {
  readonly files: readonly ClinicalFile[];
  readonly locale: AdminUiLocale;
}

export interface PatientVitalsTableContractProps {
  readonly vitalSigns: readonly VitalSignsDoc[];
  readonly locale: AdminUiLocale;
}

export interface PatientInvoicesListContractProps {
  readonly invoices: readonly SalesInvoiceDoc[];
  readonly locale: AdminUiLocale;
}

export interface PatientAuditLogTableContractProps {
  readonly auditLogs: readonly AuditEntry[];
  readonly locale: AdminUiLocale;
}

export interface PatientInBodyServerViewContractProps {
  readonly assessments: readonly InBodyAssessmentRecord[];
  readonly locale: AdminUiLocale;
}

// ============================================================================
// 4. RSC Serializability Test Guard Contract
// ============================================================================

/**
 * Pure test-time recursive validator asserting no plain JS functions or symbols
 * exist in props passed from Server Components to Client Components.
 */
export type AssertRscSerializableFn = (
  value: unknown,
  path: string,
  allowedServerActionKeys?: ReadonlySet<string>
) => void;
