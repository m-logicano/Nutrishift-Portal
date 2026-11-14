# Feature Specification: Referral Center Module (038-referral-center)

**Feature ID**: 038  
**Feature Branch**: `038-referral-center`  
**Status**: In Implementation  
**Target Surfaces**:
- `src/config/referrals.ts`
- `src/copy/referrals.ar.ts` & `src/copy/referrals.en.ts`
- `src/modules/referrals/` (domain, application, infrastructure)
- `src/components/referrals/` (badges, modals, cards)
- `src/app/admin/referrals/` (layout, outbound, inbound, directory, analytics, [id])
- `src/components/admin/AdminSidebar.tsx` (sidebar registration)

---

## 1. Overview & Business Requirements

The Referral Center is an enterprise closed-loop medical referral and patient transfer management system for Nutrishift. It decouples referrals from prescriptions, establishing `ClinicalReferral` as an autonomous root aggregate.

### Key Capabilities
1. **Outbound Dispatching**: Doctors and coordinators can refer patients to 5 scopes (Same Clinic Doctor, Internal Network Branch, Contracted Partner Facility, Known External Institution, Free-Text Custom Facility).
2. **Inbound Triage Workbench**: Receiving clinic coordinators triage incoming patient transfers (Accept/Reject with reason) and directly book patient appointments into active practitioner calendar slots.
3. **Closed-Loop Feedback**: Returning consultation notes and diagnostic summaries to the ordering physician with automated alerts, closing the referral loop.
4. **Network & Facilities Directory**: Managing pre-approved hospitals, clinics, laboratories, radiology imaging centers, and specialists with contract validity tracking.
5. **SLA & Telemetry**: Dynamic SLA timers (Emergency < 2h, Urgent < 24h, Routine < 14d) with auto-escalation flags and turnaround metrics.

---

## 2. User Stories & Acceptance Criteria

### User Story 1 - Outbound Referral Dispatch (Priority: P1)
As an attending doctor or clinic coordinator, I can dispatch an outbound clinical referral to an internal doctor, network clinic, or external partner facility with clinical context, triage urgency, and optional pre-authorization.

**Acceptance Criteria**:
- Successfully saves referral record with unique referral number (`REF-YYYYMMDD-XXXX`).
- Auto-selects "No Specialty Required" if target facility is Laboratory or Imaging Center.
- Surfaces on the Outbound Referrals Ledger with dynamic scope and urgency badges.

### User Story 2 - Inbound Triage Workbench & Direct Appointment Booking (Priority: P1)
As a receiving coordinator, I can review pending inbound referrals, accept or reject them with mandatory documentation, and directly schedule the patient into an available practitioner slot.

**Acceptance Criteria**:
- Inbound queue lists pending incoming referrals filtered by urgency and department.
- Accepting a referral opens the Direct Booking dialog, fetching live calendar slots.
- Rejection requires a mandatory structured reason.

### User Story 3 - Closed-Loop Feedback to Ordering Clinician (Priority: P2)
As a referring doctor, when my referred patient completes their consultation or tests at the receiving facility, I receive an inbox alert and can review the attached findings, closing the referral loop.

**Acceptance Criteria**:
- Completing a referral transitions status to `CLOSED_LOOP` and records the findings report.
- An in-app notification is dispatched to the originating doctor.

### User Story 4 - Facilities Directory & Contract Management (Priority: P2)
As a clinic administrator, I can maintain the directory of contracted and recognized external facilities, tracking their phone numbers, specialties, and SLA agreements.

**Acceptance Criteria**:
- Directory displays active contracted and known facilities.
- Expired contracts flag an alert badge.

---

## 3. Technology & Architecture Invariants
- Modular Monolith architecture in `src/modules/referrals/`.
- No hardcoded strings; all copy in `src/copy/referrals.ar.ts` and `src/copy/referrals.en.ts`.
- Next.js 15 App Router nested routes under `/admin/referrals/`.
- Zero `any` usage (`strict: true`).
