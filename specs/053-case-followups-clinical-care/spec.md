# Feature Specification: Clinical Case Follow-ups & Multi-Channel Care Hub (متابعة الحالات)

**Feature Branch**: `053-case-followups-clinical-care`  
**Feature Number**: `053`  
**Created**: 2026-11-11  
**Status**: Ready for Planning & Implementation  

---

## 1. Executive Summary & Problem Statement

NutriShift delivers clinical nutrition services across two distinct care channels:
1. **Online Remote Programs (`online-care`)**: Tele-nutrition video consultations, Fillout intake assessments, and asynchronous nutrition plan delivery for subscribers across Egypt, Saudi Arabia, UAE, and internationally.
2. **Physical Facility Consultations (`physical-clinic`)**: In-person clinical examinations, anthropometric measurements, on-site intake reviews, and follow-up nutrition adjustments at physical clinic branches.

### Problems Resolved:
1. **Operational vs. Clinical Conflation**: Clinical case follow-ups (`متابعة الحالات`) were grouped under front-desk daily operations (`dailyOps`), causing confusion between reception desk tasks (cashier, appointment booking, waiting queue) and clinical patient care.
2. **Missing Physical Clinic Follow-up Station**: Doctors and dietitians had no dedicated clinical station for in-person follow-ups (`/admin/clinic-care`), forcing them to navigate between front-desk reception screens (`/admin/appointments`), live queue (`/admin/queue`), and single patient files.
3. **Fragmented Health History & Vitals**: Biometric records and InBody scans were only visible per-patient on `/admin/patients/[id]`. Clinicians lacked a centralized, facility-wide Vitals & Measurements ledger to track risk metrics (BMI, WHtR, BP) and quick-log measurements during visits.
4. **Vocabulary Inconsistencies & Mock Data Anti-Patterns**: Outdated academic terminology (`Telehealth`) and mock data fallbacks in server actions violated project principles (`engineering-principles.md §1 & §2`).

---

## 2. Terminology & Modality Architecture (Option A: Modular Top-Level Hubs)

### Canonical Modality Identifiers:
- `online-care`: Remote video consultations, Fillout online intake, remote plan delivery.
- `physical-clinic`: In-person clinic consultations, branch-based appointments, on-site measurements, clinic diet plan updates.

### Route Hierarchy:
- **`متابعة الحالات` (Case Follow-ups)**:
  - `/admin/online-care`: Online Care Hub (Sub-routes: `/sessions`, `/assessments`, `/plans`)
  - `/admin/clinic-care`: Physical Clinic Care Hub (Sub-routes: `/sessions`, `/assessments`, `/plans`)
  - `/admin/vitals`: Vitals & Measurements Ledger (Cross-patient health history, InBody scans, quick capture)

---

## 3. User Scenarios & Testing *(mandatory)*

### User Story 1 - Dedicated "متابعة الحالات" Section in Navigation (Priority: P1) 🎯 MVP

As a clinic staff member (admin, doctor, dietitian),  
I want a dedicated "متابعة الحالات" (Case Follow-ups) top-level navigation group in the admin sidebar,  
So that clinical care workflows are clearly distinguished from front-desk reception operations.

**Why this priority**: Solves the core information architecture confusion immediately for all system users.

**Independent Test**: Load `/admin/dashboard` as staff. Verify:
1. "العمليات والاستقبال" (Daily Operations) contains: Dashboard, Appointments Desk, Live Queue, Patients.
2. "متابعة الحالات" (Case Follow-ups) forms a separate group containing:
   - "المتابعات الأونلاين" (`/admin/online-care`)
   - "متابعات العيادات" (`/admin/clinic-care`)
   - "السجل الصحي والقياسات" (`/admin/vitals`)

**Acceptance Scenarios**:
1. **Given** a logged-in dietitian, **When** viewing the sidebar, **Then** "متابعة الحالات" appears prominently above communication and financial tools.
2. **Given** switching language to English, **Then** group label renders as "Case Follow-ups" and items render as "Online Care", "Clinic Care", and "Vitals & Measurements".

---

### User Story 2 - Physical Clinic Follow-up Station (`/admin/clinic-care`) (Priority: P1)

As an attending clinical nutritionist or doctor,  
I want a dedicated clinic follow-up workspace at `/admin/clinic-care`,  
So that I can conduct today's scheduled physical consultations, review on-site assessments, and track due nutrition plans filtered by branch and doctor.

**Why this priority**: Empowers clinical teams with a physical clinic workspace parallel to the online workspace without receptionist noise.

**Independent Test**: Navigate to `/admin/clinic-care`. Verify:
1. Displays branch indicator and practitioner filter.
2. Sub-navigation tabs:
   - `/sessions`: Scheduled in-person consultations for today.
   - `/assessments`: In-clinic patient health assessments.
   - `/plans`: Due nutrition plan adjustments for clinic patients.
3. Does NOT display video call launch buttons or Google Meet links.

**Acceptance Scenarios**:
1. **Given** appointments for today with mixed modalities, **When** viewing `/admin/clinic-care/sessions`, **Then** ONLY appointments with `modality = 'physical-clinic'` are listed.
2. **Given** a doctor selecting a specific branch (e.g., "فرع العيادة الرئيسي"), **Then** the list updates reactively to show only visits for that facility.

---

### User Story 3 - Centralized Vitals & Measurements Ledger (`/admin/vitals`) (Priority: P2)

As a clinician or medical assistant,  
I want a centralized Vitals & Measurements feed at `/admin/vitals`,  
So that I can review recent biometric scans (weight, height, BMI, WHtR, blood pressure) across the clinic and quickly record new measurements during a consultation.

**Why this priority**: Prevents biometric isolation in individual patient files and allows fast identification of high-risk patients.

**Independent Test**: Navigate to `/admin/vitals`. Verify:
1. Chronological table of vital signs records with patient name, date, time, weight, BMI, and WHtR risk level.
2. Risk indicator badges: "خطر حشوي مرتفع" (`WHtR ≥ 0.6`), "سمنة مفرطة" (`BMI ≥ 35`), "ضغط دم مرتفع".
3. "تسجيل قياسات سريع" (Quick Vitals Capture) drawer opens and validates input before saving to ERPNext `Vital Signs`.

**Acceptance Scenarios**:
1. **Given** a patient with waist 95 cm and height 170 cm, **When** vitals are saved, **Then** WHtR is calculated as 0.56 ("خطر معتدل/مرتفع") and displayed in the ledger.
2. **Given** an InBody attachment link exists on the record, **When** clicking the attachment icon, **Then** the file opens directly in a new tab.

---

### User Story 4 - Purge Obsolete Terminology & Eliminate Mock Data (Priority: P1)

As a developer and system operator,  
I want all references to "Telehealth" purged in favor of `'online-care'` and all dummy/mock data removed from server actions,  
So that the codebase adheres to strict Clean Code and Fail-Loud principles.

**Why this priority**: Eliminates tech debt, removes confusing abstractions, and ensures zero phantom data in production.

**Independent Test**: Search codebase for `Telehealth` in contracts, actions, and UI copy. Verify zero functional occurrences outside legacy database migration adapters. Trigger `getOnlineCareTaskboardAction` with empty data and verify empty state returns with zero fake patients.

**Acceptance Scenarios**:
1. **Given** an API failure connecting to ERPNext, **When** calling care actions, **Then** the action returns a typed failure `{ success: false, error: ... }` and logs complete error context without returning mock objects.
2. **Given** the staff session is authenticated, **When** approving an assessment or updating a session status, **Then** the audit log records the actual staff user email and role.

---

## 4. Requirements *(mandatory)*

### Functional Requirements
- **FR-001**: System MUST establish a top-level sidebar group `caseFollowups` ("متابعة الحالات" / "Case Follow-ups") in `AdminSidebar.tsx` and `MobileNavDrawer.tsx`.
- **FR-002**: System MUST define the canonical modality union as `'online-care' | 'physical-clinic'` across all domain contracts.
- **FR-003**: System MUST provide nested route layout at `/admin/clinic-care` with sub-routes `/sessions`, `/assessments`, and `/plans`.
- **FR-004**: System MUST filter `/admin/clinic-care/sessions` strictly to appointments where `custom_modality = 'physical-clinic'` (or legacy `'In-Clinic'`).
- **FR-005**: System MUST provide a centralized Vitals Ledger at `/admin/vitals` with pagination, search, and risk badge classification.
- **FR-006**: System MUST provide a slide-over Quick Vitals Capture drawer to record weight, height, waist measurements, and blood pressure with automatic clinical metric calculations.
- **FR-007**: System MUST eliminate all mock data objects and silent `console.warn` fallbacks from `src/actions/online-care.ts`.
- **FR-008**: System MUST extract all UI labels, button text, and messages to `src/copy/care.ts`.

### Key Entities
- **CareSession**: Discriminated union of `OnlineCareSession` and `ClinicCareSession` extending `BaseCareSession`.
- **CareAssessment**: Standardized representation of intake or follow-up health questionnaire with biometric extraction.
- **VitalSignsRecord**: Biometric measurement event with computed WHO BMI, WHtR, BMR, and optional InBody file link.
- **NutritionPlanTask**: Actionable delivery task for primary or follow-up nutrition plan.

---

## 5. Success Criteria *(mandatory)*

### Measurable Outcomes
- **SC-001**: 100% of physical clinic appointments are manageable via `/admin/clinic-care` without accessing front-desk booking tools.
- **SC-002**: Zero references to the term `Telehealth` remain in UI strings, contracts, or active server actions.
- **SC-003**: Zero mock data items are returned in production API responses.
- **SC-004**: All verification commands (`pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`) pass with zero errors.
