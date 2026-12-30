# Next-Appointment Follow-Up Plans & One-Click Reservation Design

**Date:** 2026-12-29  
**Project:** Nutrishift Patient Portal  
**Status:** Ready for Approval (Builder Check Completed)

---

## 1. Intent & Why

Clinicians and receptionists currently have no structured way to record what a patient's next visit should look like (when they should return, which services they will need, preferred timing/modality, and preparation notes) or to convert that recommendation into a real appointment without manually re-entering everything.

- **Problem today**:
  - `Closed` (completed) appointments in `AppointmentsDirectory.tsx` have no follow-up or rebooking action.
  - `PatientProfileHeaderActions.tsx` links to `/admin/appointments/new` with no patient, practitioner, date, or service pre-fill.
  - `QuickAppointmentDialog.tsx` accepts `initialPatient`, `initialDate`, and `initialPractitionerId`, but cannot pre-fill `services[]`, modality, prep notes, or link back to a follow-up plan.
  - Patients leaving the clinic without booking on the spot silently drop off because there is no structured record of pending or overdue follow-ups.
- **Outcome we want**:
  1. Every catalog service can define an opt-in **default next-appointment plan** (interval, flexibility window, recommended next services, modality, time preference, prep notes).
  2. Completing an appointment (`Closed`) automatically generates an editable follow-up plan from the primary service's default rule, while both **doctors and receptionists** can create, customize, or dismiss plans per patient at any time.
  3. Staff can reserve a planned follow-up in **one click** from both the **Appointments View** (on completed rows) and the **Patient Profile**, with all fields pre-filled and the plan automatically closed out (`booked`) once confirmed.
  4. **Patients** can see their recommended follow-up plans on the **Patient Portal** and self-book them with pre-filled services and target dates.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Configure opt-in default follow-up plans per catalog service inside `ServiceModal.tsx`.
- Persist patient follow-up plans as first-class normalized entities in Portal MariaDB with full lifecycle tracking (`pending` → `booked` → `completed` | `cancelled`, plus dynamically derived `overdue` state).
- Automatically generate an idempotent `pending` follow-up plan when an appointment transitions to `Closed` (when its primary service has follow-up defaults enabled and no plan was already recorded for that visit).
- Allow both **doctors** and **receptionists** to manually create, edit, customize, and cancel/dismiss follow-up plans per patient.
- Enable 1-click pre-filled booking (`QuickAppointmentDialog` and `QuickBookingForm`) from:
  1. `Closed` appointment rows in `AppointmentsDirectory.tsx`
  2. `PatientProfileWorkspace.tsx` / `PatientAppointmentsList.tsx`
  3. Patient Portal Hub → `PortalBookingView.tsx` (patient self-booking)
- Keep follow-up plan state synchronized with appointment lifecycle mutations (`bookAppointment`, `cancelAppointment`, `deleteAppointment`, `updateAppointmentStatus` → `Closed` / `Cancelled` / `No-Show`, and `processEndOfDayNoShows`).

### Non-Goals
- Automated WhatsApp/SMS/email reminder campaign execution for overdue follow-ups (data model and indexes will support it cleanly in a future workflow spec, without building reminder jobs here).
- Multi-visit recurring treatment series (e.g., auto-generating 6 sequential follow-up plans from one visit).
- Per-practitioner overrides on service follow-up defaults in the UI (schema leaves room for a future `practitioner_id` extension without breaking changes).
- Syncing unbooked follow-up plans into ERPNext Desk as a custom DocType (ERPNext continues to own actual `Patient Appointment` reservations).

### Anti-Goals (Must Not Happen)
- **No flat custom fields on ERPNext `Patient` or `Item`** (`custom_next_appointment_date`, etc.) — violates Rule 14 in `.agents/rules/architectural-errors-log.md` and risks HTTP 417 schema drift.
- **No hard slot locking when creating a follow-up plan** — a plan's target date and suggested time are clinical intent/preferences; live slot validation happens at booking time via `getAvailableSlots`.
- **No Server Actions called in `useEffect` for reading/hydrating follow-up plans** — violates Rule 15; all client-side background reads must go through pure services in `src/lib/` or `src/modules/` exposed via HTTP `GET` Route Handlers.
- **No silent overwrites or duplicate auto-generated plans** — if a doctor manually enters a plan before closing a visit, closing the visit must not overwrite or duplicate it.
- **No hardcoded strings, routes, or config constants inline** — all copy lives in `src/copy/` (AR/EN) and config in `src/config/`.

---

## 3. Architectural Constraints

- **Stack**: Next.js 16 App Router, TypeScript `strict: true`, MariaDB (`src/server/db/pool.ts`), ERPNext REST API (`Patient Appointment`, `Item`), Redis catalog cache, `react-hook-form` + `zodResolver` + `formatZodError`, Tailwind CSS 4 + shadcn/ui.
- **Design System**: All portal and admin modals must follow Nutrishift's light clinical theme (`#1C3B2B` forest green, `#C59B48` ochre gold, `#FFFFFF` card surface, `#F9F8F6` sand accents) and use canonical form controls (`DateInput`, etc.) per Rules 12–13.
- **Timezone**: All date arithmetic (`target_date`, `overdue` comparison) must use clinic timezone helpers (`getClinicToday`, `addClinicDays`, `formatDateDDMMYYYY` in `src/lib/timezone.ts`).
- **Concurrency & Reliability**: Mutable follow-up plans use optimistic locking (`version` column). Post-close auto-generation must fail safely (log + Sentry capture) without rolling back the `Closed` appointment transition, matching `emitExaminationCompletedEvent`.

---

## 4. Approaches Considered

| Approach | Summary | Tradeoffs | Decision |
|---|---|---|---|
| **A. MariaDB Follow-Up Plans + Opt-In Service Defaults (Auto-Created on Close)** | Two normalized MariaDB tables (`service_follow_up_defaults`, `patient_follow_up_plans`). Closing a visit idempotently creates a `pending` plan if the primary service has defaults enabled. Unified editing inside `ServiceModal.tsx`. | **Pros:** Zero ERPNext schema risk (Rule 14); fast batched SQL hydration for Directory, Patient Profile, and Portal; zero forgotten follow-ups; opt-in per service avoids noise on standalone scans.<br>**Cons:** Unbooked plans live in Portal MariaDB rather than ERPNext Desk. | **Selected** |
| **B. Same MariaDB Schema, Manual-Save Only (No Auto-Creation)** | Same two tables, but closing a visit does not persist a plan; staff must open the follow-up modal and click Save/Book. | **Pros:** Zero auto-generated rows.<br>**Cons:** Busy staff forget to save plans at checkout, breaking Patient Profile visibility, Patient Portal self-booking, and recall tracking. | Rejected |
| **C. ERPNext Custom DocType & `Item` Custom Fields** | Provision a custom `Patient Follow Up Plan` DocType and custom fields on ERPNext `Item`. | **Pros:** Visible inside ERPNext Desk.<br>**Cons:** Heavy cross-environment provisioning, slow REST calls during Patient Profile warm-up and directory load, awkward multi-service child-table queries, breaks Portal MariaDB convention. | Rejected |

**Why a separate `service_follow_up_defaults` table instead of columns on a services table:**  
Catalog services currently live in ERPNext's `Item` DocType (cached in Redis), not in a MariaDB `services` table. A dedicated companion table in MariaDB avoids ERPNext custom-field pollution, cleanly separates clinical scheduling policy from billing/item identity, avoids sparse `NULL` fields on auxiliary/non-clinical items, and supports multi-tenant scoping and future per-doctor overrides while remaining unified inside `ServiceModal.tsx`.

---

## 5. Detailed Design

### 5.1 Data Model (MariaDB Migration)

Add a new SQL migration (next sequential migration after `065`) creating two tables:

#### Table 1: `service_follow_up_defaults`
Stores opt-in default follow-up rules per catalog service (`Item.item_code` / `CatalogService.id`).

| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `CHAR(36)` | Primary key (UUID) |
| `tenant_id` | `VARCHAR(64)` | NOT NULL |
| `catalog_item_id` | `VARCHAR(140)` | NOT NULL (matches `CatalogService.item_code`) |
| `enabled` | `TINYINT(1)` | NOT NULL DEFAULT `0` |
| `interval_days` | `INT` | NOT NULL DEFAULT `14` (positive integer, e.g., 7, 14, 21, 30) |
| `flexibility_days` | `INT` | NOT NULL DEFAULT `3` (non-negative; grace window around target date) |
| `default_services_json` | `JSON` | NOT NULL — array of `{ service_id: string, quantity: number, is_primary: boolean }` (min 1 when `enabled = 1`) |
| `default_modality` | `ENUM('In-Clinic','Telehealth')` | NULLABLE (when null, inherits from completed appointment's modality) |
| `default_time_window` | `ENUM('any','morning','afternoon','evening')` | NOT NULL DEFAULT `'any'` |
| `default_prep_notes` | `TEXT` | NULLABLE (max 1000 chars) |
| `updated_by` | `VARCHAR(190)` | NULLABLE (staff email) |
| `created_at` | `DATETIME(3)` | NOT NULL DEFAULT CURRENT_TIMESTAMP(3) |
| `updated_at` | `DATETIME(3)` | NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) |

- **Unique index**: `uq_service_followup_tenant_item (tenant_id, catalog_item_id)`

#### Table 2: `patient_follow_up_plans`
Stores individual clinical follow-up orders / recall plans for patients.

| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `CHAR(36)` | Primary key (UUID) |
| `tenant_id` | `VARCHAR(64)` | NOT NULL |
| `patient_id` | `VARCHAR(140)` | NOT NULL (ERPNext Patient ID, e.g. `PAT-2026-00008`) |
| `source_appointment_id` | `VARCHAR(140)` | NULLABLE (ERPNext `Patient Appointment.name` that originated this plan) |
| `booked_appointment_id` | `VARCHAR(140)` | NULLABLE (ERPNext `Patient Appointment.name` created when reserved) |
| `practitioner_id` | `VARCHAR(140)` | NULLABLE (recommended practitioner; null means any active practitioner) |
| `target_date` | `DATE` | NOT NULL (recommended date in clinic timezone `YYYY-MM-DD`) |
| `flexibility_days` | `INT` | NOT NULL DEFAULT `3` (`target_date + flexibility_days` defines overdue threshold) |
| `preferred_time_window` | `ENUM('any','morning','afternoon','evening')` | NOT NULL DEFAULT `'any'` |
| `suggested_time` | `VARCHAR(5)` | NULLABLE (`HH:mm` soft time hint; never a slot lock) |
| `modality` | `ENUM('In-Clinic','Telehealth')` | NOT NULL DEFAULT `'In-Clinic'` |
| `services_json` | `JSON` | NOT NULL — non-empty array of `{ service_id: string, quantity: number, is_primary: boolean }` |
| `clinical_reason` | `VARCHAR(255)` | NULLABLE (short reason shown to staff & optionally patient) |
| `prep_notes` | `TEXT` | NULLABLE (e.g., fasting 8h before InBody, bring CBC/TSH labs) |
| `source` | `ENUM('service_default','manual_doctor','manual_reception')` | NOT NULL |
| `status` | `ENUM('pending','booked','completed','cancelled')` | NOT NULL DEFAULT `'pending'` |
| `visible_to_patient` | `TINYINT(1)` | NOT NULL DEFAULT `1` |
| `version` | `INT` | NOT NULL DEFAULT `1` (optimistic locking) |
| `created_by` | `VARCHAR(190)` | NULLABLE |
| `updated_by` | `VARCHAR(190)` | NULLABLE |
| `booked_at` | `DATETIME(3)` | NULLABLE |
| `completed_at` | `DATETIME(3)` | NULLABLE |
| `cancelled_at` | `DATETIME(3)` | NULLABLE |
| `cancel_reason` | `VARCHAR(255)` | NULLABLE |
| `created_at` | `DATETIME(3)` | NOT NULL DEFAULT CURRENT_TIMESTAMP(3) |
| `updated_at` | `DATETIME(3)` | NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) |

- **Indexes**:
  - `idx_followup_patient_status (tenant_id, patient_id, status, target_date)`
  - `idx_followup_source_appt (tenant_id, source_appointment_id)`
  - `idx_followup_booked_appt (tenant_id, booked_appointment_id)`
  - `idx_followup_overdue_scan (tenant_id, status, target_date)`

#### Derived Display State (`overdue`)
- A plan is displayed as **Overdue** when `status === 'pending'` and `clinicToday > addClinicDays(flexibility_days, target_date)`.
- `overdue` is computed in domain logic (not mutated by a cron job) so it is always exact and never goes stale.

---

### 5.2 Domain Rules & Lifecycle State Machine

#### State Transitions
```
                    ┌────────────────────────────────────────────────────────┐
                    │ (Booked appointment Cancelled / Deleted / No-Show)     │
                    ▼                                                        │
[Created] ──► pending ──(Reserve / Book)──► booked ──────────────────────────┘
                │                             │
                │                             └──(Booked appt transitions to Closed)──► completed
                └──(Dismiss / Cancel)──► cancelled
```

- **Cardinality & Editing (Engineering Call)**: A patient may hold multiple concurrent `pending` plans (e.g., separate consultations or follow-ups from different visits). For a given `source_appointment_id`, at most one active `pending` plan exists; updates edit that plan in place guarded by optimistic locking (`version`). Because in-place editing handles revisions cleanly, a separate `superseded` state is intentionally omitted.

#### Service-Default Resolution on Visit Completion (`Closed`)
When `updateAppointmentStatus` (`src/modules/admin/appointment-desk.ts`) transitions an appointment to `Closed`:
1. **Complete incoming plan**: Check if any `patient_follow_up_plans` row has `booked_appointment_id = appointmentId` and `status = 'booked'`. If found, transition it to `completed` with `completed_at = NOW()`.
2. **Idempotent auto-creation of next plan**:
   - Check if a non-cancelled plan already exists with `source_appointment_id = appointmentId`. If yes (e.g., doctor already recorded a custom plan during the exam), **stop — do not overwrite or duplicate**.
   - Extract the appointment's service lines from `custom_price_snapshot.lines` (falling back to `custom_catalog_item_id`).
   - Resolve the winning default rule:
     1. Look up `service_follow_up_defaults` (`enabled = 1`) for the **primary service** (`is_primary === true`, or first service if none flagged).
     2. If the primary service has no enabled default, check remaining services in order; take the first enabled default found.
     3. If none of the visit's services have an enabled default, do nothing.
   - Compute `target_date = addClinicDays(default.interval_days, appointment.appointment_date)`; if that date is `<= clinicToday`, floor it to `addClinicDays(1, clinicToday)`.
   - Resolve `modality = default.default_modality ?? appointment.custom_modality ?? 'In-Clinic'`.
   - Insert `patient_follow_up_plans` with `source = 'service_default'`, `status = 'pending'`, `practitioner_id = appointment.practitioner`, `services_json = default.default_services_json`, `flexibility_days`, `preferred_time_window`, `prep_notes`.
3. **Failure isolation**: Wrap both follow-up hooks in `try/catch` with structured error logging + `Sentry.captureException` so a MariaDB hiccup never rolls back a `Closed` clinical visit.

#### Booking Conversion & Linking
- Extend `BookAppointmentInputSchema` (used by `bookAppointment`, `receptionBookAppointmentAction`, and `publicBookAppointmentAction`) with optional `followUpPlanId?: string` and `followUpPlanVersion?: number`.
- **Pre-booking validation** (when `followUpPlanId` is provided):
  - Verify the plan exists for `tenantId`, belongs to the booking's `patientId`, and is currently `status = 'pending'`. If `followUpPlanVersion` is passed and mismatches, return a clear conflict error prompting refresh.
  - Note: Staff may still adjust the date, practitioner, modality, or services inside the booking modal before confirming — the booked appointment reflects their final selection, and the plan transitions to `booked` linking `booked_appointment_id`.
- **Post-booking link**: Immediately after ERPNext returns the created `appointmentId`, update the plan to `status = 'booked'`, `booked_appointment_id = appointmentId`, `booked_at = NOW()`, `version = version + 1`.
  - If the ERPNext booking succeeds but the MariaDB link update fails, log loudly + capture in Sentry and return a non-blocking warning in the booking response so the receptionist knows the appointment was created.
- **Standalone booking assistance**: When staff open `QuickAppointmentDialog` or `QuickBookingForm` directly and select a patient who has one or more `pending` follow-up plans, display an inline suggestion banner: *"This patient has a pending follow-up plan (Target: DD/MM — Services) — Apply & Link"*. Clicking Apply populates the form and attaches `followUpPlanId`; ignoring it leaves the pending plan untouched.

#### Cancellation, Deletion & No-Show Rollback (Engineering Call)
- Hook **all four** paths where a booked appointment stops being fulfilled:
  1. `cancelAppointment` (`src/modules/appointments/application/cancel-appointment.action.ts`)
  2. `deleteAppointment` (`src/modules/appointments/application/delete-appointment.action.ts`)
  3. `updateAppointmentStatus` (`src/modules/admin/appointment-desk.ts`) when transitioning to `Cancelled` or `No-Show`
  4. `processEndOfDayNoShows` (`src/modules/appointments/application/process-no-shows.job.ts`, BullMQ worker-safe) when marking unattended visits `No-Show`
- Whenever any of these completes for `appointmentId`, look up any `patient_follow_up_plans` row where `booked_appointment_id = appointmentId` and `status = 'booked'`, and revert it to `status = 'pending'`, clearing `booked_appointment_id = NULL` and `booked_at = NULL`, and incrementing `version`. This ensures missed or cancelled follow-ups automatically re-enter recall/overdue tracking rather than remaining stuck in `booked`.
- Wrap rollback hooks in fail-safe logging + Sentry capture so a MariaDB error never rolls back ERPNext cancellation or no-show processing.
- In `rescheduleAppointment`: because ERPNext reschedules in-place on the same `appointmentId`, the link stays valid automatically (no plan status change needed).

#### Deleted / Deactivated Catalog Services Guard
- When displaying or pre-filling a follow-up plan whose `services_json` contains a `service_id` that was later deactivated or removed from the catalog:
  - Display the service code/fallback label with a clear warning badge (`Unavailable service`) in the plan card.
  - When converting to a booking, pre-select only active services and surface a visible warning banner so staff/patient can replace or confirm the service list before booking (never fail silently).

---

### 5.3 Module Architecture & API Boundaries

Create a dedicated feature module `src/modules/follow-up-plans/` following the repository's clean layered architecture:

- `src/config/follow-up-plans.ts` — constants (status enum, time windows, interval presets `[7, 14, 21, 30]`, default flexibility days `3`, API route builders, RBAC rules).
- `src/copy/follow-up-plans.ts` — centralized AR/EN copy for Catalog defaults, Plan Editor modal, Directory badges, Patient Profile cards, and Patient Portal self-booking.
- `src/modules/follow-up-plans/domain/`
  - `follow-up-plan.types.ts` — Zod schemas & strict types (`FollowUpServiceLine`, `ServiceFollowUpDefault`, `PatientFollowUpPlan`, `FollowUpPlanStatus`, `PreferredTimeWindow`, `FollowUpPlanSource`).
  - `follow-up-plan.policy.ts` — pure domain functions: `isFollowUpPlanOverdue`, `resolveDefaultPlanForCompletedVisit`, `computeTargetDate`, `canTransitionFollowUpStatus`.
- `src/modules/follow-up-plans/infrastructure/`
  - `service-follow-up-default.repo.ts` — MariaDB repository (`getByCatalogItemId`, `getMapByCatalogItemIds`, `upsert`, `listAllEnabled`).
  - `patient-follow-up-plan.repo.ts` — MariaDB repository (`create`, `updateWithOptimisticLock`, `findById`, `listByPatientId`, `getMapBySourceAppointmentIds`, `markBooked`, `markCompletedByBookedAppointment`, `revertToPendingByBookedAppointment`, `cancel`).
- `src/modules/follow-up-plans/application/`
  - `auto-create-follow-up-on-close.service.ts` — called from `updateAppointmentStatus` on `Closed`.
  - `manage-follow-up-plan.service.ts` — create, edit, dismiss/cancel, link-to-booking, and portal read queries.
  - `service-follow-up-default.service.ts` — read/save service default policies alongside catalog service management.
- **Mutations (Server Actions)** in `src/actions/follow-up-plans.ts`:
  - `createFollowUpPlanAction`
  - `updateFollowUpPlanAction`
  - `cancelFollowUpPlanAction`
- **Reads (HTTP `GET` Route Handlers — Rule 15 Compliant)**:
  - `GET /api/admin/patients/[id]/sections` — extend existing `appointments` section payload in `src/lib/patients/patient-profile-sections.service.ts` to return `followUpPlans: PatientFollowUpPlan[]` alongside `appointments`.
  - `GET /api/admin/patients/[id]/follow-up-plans` — lightweight endpoint used by `QuickAppointmentDialog` / `QuickBookingForm` to check for pending plans when a patient is selected.
  - `GET /api/portal/follow-up-plans` — patient-authenticated endpoint returning only the logged-in patient's `pending` plans with `visible_to_patient = true` (hydrated with active service names and practitioner names).

---

### 5.4 User Interfaces & Entry Points

#### 1. Catalog Service Default Configuration (`ServiceModal.tsx`)
- Add a collapsible **"Default Next Appointment Plan"** section inside `ServiceModal.tsx`:
  - Switch: *Enable automatic next-appointment plan when this service completes*
  - Interval: quick chips (`+1 Week`, `+2 Weeks`, `+3 Weeks`, `+1 Month`) + custom days input, plus Flexibility Window (days, default `3`)
  - Default Recommended Services: multi-select service picker with quantity and primary-service marker (defaults to the clinic's follow-up service or self)
  - Default Modality (`Same as visit` / `In-Clinic` / `Telehealth`) and Preferred Time Window (`Any` / `Morning` / `Afternoon` / `Evening`)
  - Default Preparation Notes textarea
- `saveCatalogServiceAction` persists ERPNext `Item` fields and upserts `service_follow_up_defaults` in MariaDB; catalog admin table shows a subtle indicator badge (e.g., `Follow-up: +14d`) on configured services.

#### 2. Follow-Up Plan Editor Modal (`FollowUpPlanDialog.tsx` — Shared for Doctors & Receptionists)
- Built with `react-hook-form` + `zodResolver` + canonical `DateInput` (Rule 12) in Nutrishift light clinical theme (Rule 13).
- Fields:
  - Target Date (`DateInput` + quick offset chips `+1w`, `+2w`, `+3w`, `+1m`) + Flexibility Window (days)
  - Preferred Time Window (`Any` / `Morning` / `Afternoon` / `Evening`) + optional **Suggested Time** (`HH:mm` soft hint, clearly labeled as preferred time rather than reserved slot)
  - Recommended Services (multi-select with quantities + primary flag, showing estimated total duration)
  - Recommended Practitioner (defaults to current visit's doctor, overridable)
  - Modality (`In-Clinic` / `Telehealth`)
  - Clinical Reason & Preparation Notes
  - Toggle: *Visible to patient in Patient Portal* (default ON)
- Two footer actions (RBAC-gated):
  - **Save Plan** — visible to all `clinicalTeam` roles (doctors, nurses, receptionists, managers, admins); persists the `pending` plan for checkout or patient portal self-booking.
  - **Save & Reserve Now** — visible **only** to `frontdeskOps` roles (`admin`, `clinic_manager`, `receptionist`); persists the plan and immediately opens `QuickAppointmentDialog` pre-filled with this plan.

#### 3. Appointments View (`AppointmentsDirectory.tsx` — Completed Rows)
- `getAppointmentsListAction` batch-loads follow-up plans by `source_appointment_id` for all returned rows in 1 SQL query.
- On `Closed` rows, display an explicit Follow-Up action cluster:
  - **`pending` / `overdue` plan exists**: compact pill showing target date + service count (amber/rose tint if overdue) + **Edit Plan** trigger (all `clinicalTeam`) + 1-click **Reserve Next** button (`frontdeskOps` only).
  - **`booked` plan exists**: emerald badge **Next Visit Booked** with target/booked reference (read-only confirmation that checkout follow-up is closed).
  - **No plan exists**: subtle **Plan Next Visit** (or **Plan / Reserve Next** for `frontdeskOps`) button opening `FollowUpPlanDialog` pre-filled with the completed visit's practitioner and primary/follow-up service defaults if available.

#### 4. Patient Profile (`PatientProfileWorkspace.tsx` & `PatientAppointmentsList.tsx`)
- **Appointments Section**: Render a dedicated **"Recommended Next Visits"** card above the appointments timeline listing active `pending` (and `overdue`) plans, plus a collapsible history toggle for `booked` / `completed` / `cancelled` plans.
  - Each pending plan card displays: Target Date (and overdue badge if past window), Preferred Time Window / Suggested Time, Recommended Services chips, Practitioner, Modality, Prep Notes, and Source badge (`Service Default` | `Doctor` | `Reception`).
  - Actions: **Reserve Now** (`frontdeskOps` only — opens `QuickAppointmentDialog` pre-filled), **Edit**, **Dismiss/Cancel**, plus a header **+ Plan Next Visit** button (`clinicalTeam`).
- **Overview (`Data` tab)**: When the patient has at least one `pending` or `overdue` plan, render a compact highlight strip at the top of Overview with a 1-click **Reserve Next Visit** button (`frontdeskOps`) or **View / Edit Plan** shortcut (`dietitian`/`nurse`).
- **Header Quick Action (`PatientProfileHeaderActions.tsx`)**: Keep RBAC consistent and update the "Book Appointment" button for `frontdeskOps` to open `QuickAppointmentDialog` pre-filled with the current patient (or pass `?patientId=...` to `/admin/appointments/new`).

#### 5. Pre-Filled Booking Dialog & Form (`QuickAppointmentDialog.tsx` & `QuickBookingForm.tsx`)
- Upgrade `QuickAppointmentDialog.tsx` from single-service (`selectedCatalogItemId`) to multi-service `BookingServiceLine[]` (matching `QuickBookingForm.tsx` and `bookAppointment`; UI caps line quantity to `1` per service while preserving `quantity: number` in `services_json` — Engineering Call).
- Extend props on both `QuickAppointmentDialog.tsx` and `QuickBookingForm.tsx` with:
  - `initialServices?: BookingServiceLine[]`
  - `initialModality?: 'In-Clinic' | 'Telehealth'`
  - `initialSuggestedTime?: string`
  - `initialNotes?: string`
  - `followUpPlanId?: string`
  - `followUpPlanVersion?: number`
- Also support URL query pre-fill on `/admin/appointments/new` (`?patientId=...&followUpPlanId=...`) so direct links work seamlessly.
- When opened with a `followUpPlanId`:
  - Show a compact context banner (*"Reserving Follow-Up Plan — Target: DD/MM (±3d), Preferred: Afternoon"*).
  - Pre-select patient, practitioner, modality, services, notes, and jump the date picker to `target_date`.
  - If `suggested_time` matches an available live slot on `target_date`, highlight/pre-select it; otherwise highlight slots in `preferred_time_window`. If `target_date` is full or a day off, surface the nearest available dates around `target_date` using the existing day-status calendar.

#### 6. Patient Portal Visibility & Self-Booking (Locked Prescribed Bundle)
- **Portal Hub / Profile Appointments section**: Fetch `GET /api/portal/follow-up-plans`. When a patient has one or more `pending` plans (`visible_to_patient = true`), display a clean Nutrishift-branded **"Recommended Next Visit"** card showing:
  - Doctor name, Target Date window (e.g., *Recommended around 12/01/2027*), Recommended Services, Modality, Preparation Notes, and a primary **"Book This Follow-Up"** button.
- **Auth & Identity Binding on `/book?followUpPlanId=<id>` (Engineering Call)**:
  - Because `/book` is otherwise a public route, when `followUpPlanId` is present the server **must require an authenticated patient session** (unauthenticated visitors are redirected to sign-in with return URL rather than exposing plan details or falling back to phone lookup).
  - Verify `plan.patient_id === session.patientId`, `plan.status === 'pending'`, and `plan.visible_to_patient === true`; if invalid or unauthorized, show a clear localized error state and do not load the plan.
  - Hide/disable the **"Booking for another person"** (`isBookingForOther`) toggle while booking a prescribed follow-up plan, and bind `publicBookAppointmentAction` strictly to the authenticated session's `patientId` (bypassing phone-based identity resolution).
- **Locked Prescribed Bundle Flow (`PortalBookingView.tsx` & `publicBookAppointmentAction`)**:
  - When loaded with a verified `followUpPlanId`, Steps 1 (Doctor) and 2 (Services & Modality) are rendered as a **locked doctor-ordered bundle summary** (patients cannot drop prescribed services like `inbody_scan` or alter modality/doctor).
  - If `plan.practitioner_id` is set, the stepper opens directly on **Step 3 (Date & Slot)** centered on `target_date`. If `plan.practitioner_id` is `null` ("any doctor"), the patient selects a doctor on Step 1 and then jumps directly to Step 3 (with Services & Modality still locked).
  - Extend `PublicBookingInputSchema` and `publicBookAppointmentAction` with optional `followUpPlanId?: string` and `followUpPlanVersion?: number`. When `followUpPlanId` is supplied, the server **re-loads the authoritative plan from MariaDB** and passes its `practitioner_id`, multi-service `services_json`, and `modality` directly to `bookAppointment` — bypassing the `publicOnly` catalog filter so prescribed `inbody_scan` / `auxiliary` services book cleanly without exposing them in the public catalog for ad-hoc bookings.
  - Once confirmed, the plan transitions to `booked` and records `booked_appointment_id`.

---

### 5.5 Permissions & RBAC

| Capability | Allowed Roles | Enforcement |
|---|---|---|
| Configure Service Follow-Up Defaults | `STAFF_ROLE_GROUPS.clinicManagement` (`admin`, `clinic_manager`) | Server Action `requireStaff` (matches `saveCatalogServiceAction`) |
| View / Create / Edit / Cancel Patient Follow-Up Plans | `STAFF_ROLE_GROUPS.clinicalTeam` (`admin`, `clinic_manager`, `dietitian`, `nurse`, `receptionist`) | Server Action `requireStaff` + API Route guard |
| Convert Follow-Up Plan to Booking (Admin) | `STAFF_ROLE_GROUPS.frontdeskOps` (`admin`, `clinic_manager`, `receptionist` only) | `receptionBookAppointmentAction` (preserves existing RBAC; doctors/nurses see `Save Plan` only) |
| View Own Follow-Up Plans & Self-Book (Portal) | Authenticated Patient (`session.patientId === plan.patient_id` & `visible_to_patient = true`) | Session ownership check on `GET /api/portal/follow-up-plans`, `/book?followUpPlanId=`, and `publicBookAppointmentAction` |

---

### 5.6 Recommended Rollout Phases

The architecture supports building both phases cleanly in sequence or in one milestone:
- **Phase 1 (Clinic Core — Admin & Clinical Operations)**: MariaDB migration, `follow-up-plans` module, Catalog `ServiceModal` defaults, auto-generation & completion hooks on `Closed` + cancellation rollback, `FollowUpPlanDialog`, `QuickAppointmentDialog` / `QuickBookingForm` multi-service pre-fill + pending-plan banner, `AppointmentsDirectory` `Closed` row actions, and `PatientProfileWorkspace` cards.
- **Phase 2 (Patient Portal Self-Booking)**: `GET /api/portal/follow-up-plans`, Portal Hub recommended-visit card, `PortalBookingView` `?followUpPlanId=` pre-filled jump to Step 3, and `publicBookAppointmentAction` linking.

---

## 6. Left to the Builder

The builder has discretion over:
- Exact migration sequence number (`066-...` or next available at implementation time) and whether table DDL is also mirrored in `src/server/db/schema.ts` per project convention.
- Internal component breakdown, visual styling details within Nutrishift's light clinical tokens, and exact AR/EN copy phrasing in `src/copy/follow-up-plans.ts`.
- Exact query batching implementation inside `getAppointmentsListAction` and `getPatientProfileSectionsBundle`.
- Unit and integration test structure covering domain rules, optimistic locking, idempotent closeout creation, booking linking, cancellation rollback, and RBAC guards.
