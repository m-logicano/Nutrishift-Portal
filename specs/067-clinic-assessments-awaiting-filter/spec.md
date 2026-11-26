# Feature Specification: Clinic Care Assessments Awaiting Filling Filter & Review Workflow

**Feature Branch**: `067-clinic-assessments-awaiting-filter`  
**Created**: 2026-11-14  
**Status**: Ready for Planning & Implementation  
**Input**: User request: In `/admin/clinic-care/assessments` ("استبيانات وفحوصات العيادة"), add "sent and waiting filling" filter/list and ensure doctors can seamlessly flag submitted intake assessments as reviewed.

---

## 1. Executive Summary & Problem Statement

At NutriShift physical clinic facilities, patient intake questionnaires (Fillout forms) are dispatched to patients upon booking or arrival at the reception desk. However, clinicians and dietitians navigating to **`http://localhost:3001/admin/clinic-care/assessments`** currently only see submitted assessment documents (`Submitted`, `In_Review`, `Conflict`, `Approved`).

### Problems Resolved:
1. **Intake Visibility Blindspot**: Clinicians have no visibility into which clinic patients have received an assessment form link and are still filling it out ("مرسل وبانتظار التعبئة"). Staff must leave the clinical hub and check `/admin/appointments` row by row to see dispatch status.
2. **Clinical Queue Confusion**: When patients sit in the clinic waiting area with forms sent to their phones, clinicians see 0 pending items under clinic care and cannot copy/open/resend form links from their clinical cockpit.
3. **Audit & Review Workflow Clarity**: Clinicians need unambiguous feedback and actions to review, approve, and add staff notes to submitted intakes, syncing biometric vitals and approved assessments to ERPNext medical records with full audit trail.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - "مرسل وبانتظار التعبئة" (Sent & Awaiting Filling) Filter & List (Priority: P1) 🎯 MVP

As a clinic doctor or dietitian,  
I want a dedicated "مرسل وبانتظار التعبئة" (Sent & Awaiting Filling) tab in `/admin/clinic-care/assessments`,  
So that I can immediately see which in-clinic patients have received their assessment questionnaire but have not yet completed it.

**Why this priority**: Solves the core visibility gap immediately for clinicians managing waiting patients.

**Independent Test**:
1. Dispatch an assessment form for a clinic appointment (status `sent`, `submitted_assessment_id = NULL`).
2. Navigate to `/admin/clinic-care/assessments?status=Sent_Awaiting`.
3. Verify the item appears with patient name, phone number, appointment ID, form name, and dispatch status badge (`مرسل عبر واتساب`).

**Acceptance Scenarios**:
1. **Given** 3 clinic appointments with dispatched forms awaiting patient completion, **When** viewing `/admin/clinic-care/assessments`, **Then** a filter tab `مرسل وبانتظار التعبئة` displays with count badge `(3)`.
2. **Given** clicking the `مرسل وبانتظار التعبئة` tab, **Then** only unsubmitted dispatches (`submitted_assessment_id IS NULL`) matching the physical-clinic modality are shown.
3. **Given** an awaiting dispatch row, **When** clicking "نسخ الرابط" (Copy URL), **Then** the personalized Fillout URL is copied to clipboard and shows a checkmark indicator.
4. **Given** an awaiting dispatch row, **When** clicking "فتح النموذج" (Open Form), **Then** the personalized form URL opens in a new browser tab.
5. **Given** an awaiting dispatch row, **When** clicking the WhatsApp button, **Then** the prefilled Arabic intake message with link is delivered or opened via WhatsApp.

---

### User Story 2 - Stage 2: Assessment Submission & Intake Review Workflow (Priority: P1)

As a clinical dietitian or physician,  
I want to audit submitted questionnaires and flag them as `In_Review` or `Approved` with clinical notes,  
So that the patient's verified vitals and health history are recorded into their medical file with authenticated audit trail.

**Why this priority**: Core clinical governance requirement ensuring only audited patient data affects care plans.

**Independent Test**:
1. Open a submitted assessment (`status = 'Submitted'`).
2. Click "عرض التقييم" (View Assessment).
3. Add clinical notes and click "اعتماد التقييم" (Approve).
4. Verify status updates to `Approved`, audit log records doctor email, and ERPNext vitals sync cleanly.

**Acceptance Scenarios**:
1. **Given** a submitted assessment on `/admin/clinic-care/assessments`, **When** clicking "عرض التقييم", **Then** the clinical review workspace opens with clinical alerts, question breakdown, and `AssessmentReviewActionsBar`.
2. **Given** entering staff notes and clicking "اعتماد التقييم", **Then** the state transitions to `Approved` with optimistic lock protection.
3. **Given** returning to `/admin/clinic-care/assessments`, **Then** the assessment displays under the "معتمد ومكتمل" (`Approved`) tab with green badge.

---

### User Story 3 - Real-Time Transition from Dispatched to Submitted (Priority: P2)

As clinic staff,  
I want a dispatched form to automatically disappear from "مرسل وبانتظار التعبئة" and appear under "جديد (قيد المراجعة)" upon webhook submission,  
So that the queue always reflects real-time clinical reality without ghost rows.

**Why this priority**: Eliminates dual-counting and ensures immediate notification of completed questionnaires.

**Independent Test**:
Submit answers to an awaiting form URL via Fillout webhook simulator. Verify the row vanishes from `Sent_Awaiting` and appears in `Submitted`.

**Acceptance Scenarios**:
1. **Given** a dispatched form in `Sent_Awaiting`, **When** the patient submits via Fillout webhook, **Then** `submitted_assessment_id` is linked in MariaDB.
2. **Given** reloading `/admin/clinic-care/assessments`, **Then** `Sent_Awaiting` counter decrements by 1 and `Submitted` counter increments by 1.

---

## 3. Edge Cases

- **Multiple Forms per Appointment**: If an appointment has 2 forms dispatched (e.g. Primary Intake + InBody Form), both render as distinct awaiting tasks.
- **Cancelled Appointments**: Dispatches belonging to cancelled appointments (`status = 'Cancelled'`) are excluded from active awaiting queues.
- **Missing Phone Number**: Fallback to clinic placeholder phone without breaking WhatsApp button layout.
- **Unregistered / Conflict Submissions**: Handled via existing `Conflict` queue and `ConflictResolutionDialog`.

---

## 4. Requirements *(mandatory)*

### Functional Requirements
- **FR-001**: System MUST add a `listAwaitingDispatches` method to `assessmentDispatchRepository` querying rows where `submitted_assessment_id IS NULL`.
- **FR-002**: System MUST filter awaiting dispatches by modality cohort (`physical-clinic` for `/admin/clinic-care`, `online-care` for `/admin/online-care`).
- **FR-003**: System MUST add `Sent_Awaiting` to the filter pill bar in `AssessmentsQueueView` with an active counter badge.
- **FR-004**: System MUST render direct action controls (Copy Link, Open Form, WhatsApp Resend) for awaiting rows without routing to non-existent review IDs.
- **FR-005**: System MUST maintain full Arabic copy localization in `src/copy/assessments.ar.ts` and `src/copy/care.ts`.
- **FR-006**: System MUST enforce authenticated doctor attribution (`requireStaff('admin', 'dietitian')`) on all review state transitions.

---

## 5. Success Criteria *(mandatory)*

- **SC-001**: Clinicians can view and action all unsubmitted clinic forms on `/admin/clinic-care/assessments?status=Sent_Awaiting`.
- **SC-002**: Zero 404 errors when clicking actions on unsubmitted rows.
- **SC-003**: Submitted assessments can be reviewed and approved with 100% audit attribution in `audit_logs`.
- **SC-004**: Verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) passes with zero warnings or errors.
