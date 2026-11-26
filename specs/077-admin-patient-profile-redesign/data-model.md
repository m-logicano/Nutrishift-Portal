# Data Model: Admin Full Patient Profile Redesign

**Feature**: `077-admin-patient-profile-redesign`  
**Date**: 2026-11-18  
**Spec**: [spec.md](spec.md)

---

## Overview

This feature introduces **no new database tables or ERPNext DocType mutations** (Principle IV — Non-Destructive External Integration). It projects existing validated ERPNext schemas (`PatientDoc` and `AppointmentDoc`) into strongly typed, read-only presentation view models and derived clinical metrics.

---

## Source Entities (Existing, Validated at Boundary)

### 1. `PatientDoc` (`src/lib/erpnext/types.ts` — `PatientDocSchema`)

| Group | Field | Type | Display Location |
|---|---|---|---|
| **Identity** | `name` | `string` | Hero Header (Copyable ID badge) + Personal Dossier |
| | `patient_name` | `string` | Hero Header (H1 + Monogram initial) |
| | `customer` | `string \| null \| undefined` | Hero Header meta + Billing & Family Dossier |
| | `status` | `string` (default `'Active'`) | Hero Header status pill |
| | `creation` | `string \| undefined` | Hero Header meta + Personal Dossier |
| **Contact** | `mobile` | `string \| null \| undefined` | Hero Contact Bar + WhatsApp & Call quick actions |
| | `email` | `string \| null \| undefined` | Hero Contact Bar |
| | `country` | `string \| null \| undefined` | Hero Contact Bar + Personal Dossier |
| **Demographics** | `sex` | `string \| null \| undefined` | Hero Identity Strip + Personal Dossier |
| | `dob` | `string \| null \| undefined` | Hero Age Pill + Personal Dossier (DOB + Age) |
| | `blood_group` | `string \| null \| undefined` | Hero Contact Bar + Personal Dossier |
| | `occupation` | `string \| null \| undefined` | Personal Dossier |
| | `custom_job_company` | `string \| null \| undefined` | Personal Dossier (Employer / Company) |
| | `custom_referral_source` | `string \| null \| undefined` | Personal Dossier (Referral Source) |
| | `workflow_state` | `string \| null \| undefined` | Personal Dossier (Intake / Lifecycle State) |
| **Clinical** | `allergies` | `string \| null \| undefined` | **Persistent Layout Alert Banner** (when non-empty) + Clinical Dossier |
| | `medical_history` | `string \| null \| undefined` | Clinical Background Dossier |
| | `primary_healthcare_practitioner` | `string \| null \| undefined` | Hero Contact Bar + Clinical Background Dossier |
| **Insurance** | `custom_insurance_company` | `string \| null \| undefined` | Insurance Coverage Dossier + KPI Coverage Card |
| | `custom_insurance_plan` | `string \| null \| undefined` | Insurance Coverage Dossier |
| | `custom_insurance_policy_no` | `string \| null \| undefined` | Insurance Coverage Dossier |
| | `custom_insurance_code` | `string \| null \| undefined` | Insurance Coverage Dossier |
| | `custom_insurance_expiry` | `string \| null \| undefined` | Insurance Coverage Dossier |
| **Subscription** | `custom_subscription_tier` | `string` (default `'free'`) | Hero `SubscriptionStatusBadge` + KPI Subscription Card + Billing Dossier |
| | `custom_subscription_expires_at` | `string \| null \| undefined` | KPI Subscription Card + Billing Dossier + Badge warning dot |
| **Family** | `custom_family_role` | `string \| null \| undefined` | Billing & Family Dossier |
| | `custom_primary_patient` | `string \| null \| undefined` | Billing & Family Dossier (clickable link to `/admin/patients/[id]`) |

### 2. `AppointmentDoc` (`src/lib/erpnext/types.ts` — `AppointmentDocSchema`)

Consumed exclusively on the default overview route (`src/app/admin/patients/[id]/page.tsx`) for:
- `PatientOverviewKpiStrip` (visit counts, upcoming visit, last visit date)
- `PatientAppointmentsList` (visit timeline cards + `AppointmentAssessmentsModal` trigger)

---

## Derived View Models (Pure Read-Only)

### 3. `SubscriptionExpirySnapshot`

```typescript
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
```

**State Transition / Classification Rules**:
1. If `tier.toLowerCase() === 'free'` (or empty): `state = 'free'`, `daysRemaining = null`, `isExpiringSoon = false`, `isExpired = false`.
2. Else if `expiresAt` is missing or unparseable: `state = 'no_expiry'`, `daysRemaining = null`.
3. Else compute `daysRemaining = Math.ceil((expiryUtcMs - todayStartUtcMs) / MS_PER_DAY)`:
   - `daysRemaining < 0` → `state = 'expired'`, `isExpired = true`, `isExpiringSoon = false`.
   - `0 <= daysRemaining <= EXPIRING_SOON_THRESHOLD_DAYS (7)` → `state = 'expiring_soon'`, `isExpiringSoon = true`, `isExpired = false`.
   - `daysRemaining > 7` → `state = 'active'`, `isExpiringSoon = false`, `isExpired = false`.

### 4. `PatientVisitKpiSummary`

```typescript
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
```

**Derivation Rules**:
- `completedVisits`: appointments with `status === 'Closed'`.
- `cancelledOrNoShowVisits`: appointments with `status === 'Cancelled' || status === 'No-Show'`.
- `upcomingVisits`: appointments with status in `['Scheduled', 'Open', 'Checked In', 'Rescheduled', 'In Examination']` AND `appointmentDate >= todayIso` (anchored to `CLINIC_TIMEZONE`).
- `nextAppointment`: the chronologically earliest appointment among upcoming visits (ascending by `date`, then `time`).
- `lastCompletedDate`: the most recent `appointment_date || encounter_date` among `Closed` appointments.

### 5. `PatientClinicalFlags`

```typescript
export interface PatientClinicalFlags {
  readonly hasAllergies: boolean;
  readonly allergiesText: string | null;
  readonly hasMedicalHistory: boolean;
  readonly medicalHistoryText: string | null;
  readonly hasInsurance: boolean;
  readonly hasFamilyLinkage: boolean;
}
```

**Validation Rules**:
- All text presence checks trim whitespace (`(val ?? '').trim()`). Whitespace-only strings are treated as absent (`null` / `false`), preventing empty alert banners.
- `hasInsurance` is `true` iff any of `custom_insurance_company`, `custom_insurance_plan`, `custom_insurance_policy_no`, or `custom_insurance_code` is non-empty after trimming.
- `hasFamilyLinkage` is `true` iff `custom_family_role` or `custom_primary_patient` is non-empty after trimming.
