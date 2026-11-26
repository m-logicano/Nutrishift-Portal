# Feature Specification: Centralized Patient Profile Link Component

**Feature Branch**: `088-patient-profile-link`  
**Created**: 2026-11-22  
**Status**: Draft  
**Input**: User request: "want check places where patient name appears like viewing appointments and so on to make patient name a URL to his profile opening in a new tab, make it a centralized reusable DRY component"

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reusable Canonical `PatientProfileLink` Component (Priority: P1)

As a clinic receptionist, doctor, or billing admin,  
I want a unified, reusable link component for patient names across all views,  
So that clicking any patient name seamlessly opens their full profile in a new browser tab without losing my current place or context.

**Why this priority**:
Provides the fundamental DRY building block that eliminates repetitive, fragmented link implementations across the admin portal and guarantees consistent target-blank tab opening with isolated event propagation.

**Independent Test**:
Can be tested via Vitest unit tests in `src/components/admin/__tests__/PatientProfileLink.test.tsx` verifying:
- Renders anchor tag with correct href `/admin/patients/[encodedId]` using centralized config.
- Has `target="_blank"` and `rel="noopener noreferrer"`.
- Prevents event bubbling (`e.stopPropagation()`) when clicked inside interactive parents.
- Displays `patientName`, custom `children`, or fallback to `patientId`.

**Acceptance Scenarios**:
1. **Given** a valid `patientId="PAT-001"` and `patientName="أحمد محمد"`, **When** rendered, **Then** an anchor tag `<a href="/admin/patients/PAT-001" target="_blank" rel="noopener noreferrer">` is produced displaying "أحمد محمد".
2. **Given** `patientName` is null or empty, **When** rendered with `patientId="PAT-001"`, **Then** the link displays "PAT-001" as fallback text.
3. **Given** `PatientProfileLink` is clicked inside an element with an `onClick` handler, **When** the link is clicked, **Then** `e.stopPropagation()` executes and the parent click handler is not triggered.
4. **Given** `showIcon={true}`, **When** rendered, **Then** an `ExternalLink` icon is displayed adjacent to the patient name.

---

### User Story 2 - Integration in Appointments & Desk Management (Priority: P1)

As an appointments desk operator or clinic manager,  
I want patient names in the Appointments Directory table, Calendar View popovers, Payment Proof dialog, and Admin Dashboard to be links opening in a new tab,  
So that I can quickly review patient history without interrupting appointment scheduling or daily desk management.

**Why this priority**:
Appointments and desk management are the highest-traffic operational views where staff frequently need quick access to patient medical records.

**Independent Test**:
Navigate to `/admin/appointments` (both Table and Calendar views) and `/admin/dashboard`, click the patient name, and verify it opens `/admin/patients/[patientId]` in a new tab without triggering row selection or parent dialogs.

**Acceptance Scenarios**:
1. **Given** the Appointments Directory table at `/admin/appointments`, **When** the operator clicks the patient name in any row, **Then** the patient's full profile opens in a new tab (`target="_blank"`).
2. **Given** an appointment in the Appointments Calendar View, **When** viewing the appointment popover, **Then** the patient name is an active link opening their profile in a new tab.
3. **Given** a payment proof in `PaymentProofReviewDialog`, **When** reviewing transfer details, **Then** the patient name links to their profile in a new tab.
4. **Given** the Admin Dashboard `/admin/dashboard`, **When** viewing today's upcoming appointments widget, **Then** each patient name links to their profile in a new tab.

---

### User Story 3 - Integration in Clinical Care & Assessments (Priority: P2)

As a clinical dietitian or care manager,  
I want patient names in Clinic Plans, Assessments Queue, Care Session cards, Vitals cards, and Online Care task cards to link directly to the patient's profile in a new tab,  
So that clinical evaluations and plan reviews can reference the full patient chart instantly.

**Why this priority**:
Clinical care workflows require frequent cross-referencing with anthropometric history, past dietary recalls, and medical alerts.

**Independent Test**:
Inspect Clinic Plans table (`/admin/clinic-care/plans`), Assessments Queue (`/admin/clinic-care/assessments`), Care Session cards, and Vitals Ledger cards, verifying patient name links open full profile in a new tab.

**Acceptance Scenarios**:
1. **Given** the Clinic Plans table (`ClinicPlansTable`), **When** viewing a plan, **Then** the patient name links to `/admin/patients/[patientId]` in a new tab.
2. **Given** the Assessments Queue (`AssessmentsQueueView`), **When** viewing submitted assessments, **Then** the patient name links to `/admin/patients/[patientId]` in a new tab.
3. **Given** `CareSessionCard` and `VitalsMetricsCard`, **When** rendered, **Then** existing internal links are updated to use `PatientProfileLink` with `target="_blank"`.
4. **Given** `CareTaskCard`, **When** an asynchronous care task is shown, **Then** the patient name links to their profile in a new tab.

---

### User Story 4 - Integration in Financial Ledgers, Subscriptions & Referrals (Priority: P3)

As a receptionist or finance officer,  
I want patient names in Invoices, Subscriptions, and Referral ledgers to link to the patient profile in a new tab,  
So that customer billing questions and referral intakes can be verified against the patient's clinical file immediately.

**Why this priority**:
Completes the system-wide consistency so that any time a patient name appears anywhere in the admin portal, it consistently behaves as a portal into their medical record.

**Independent Test**:
Check Sales Invoices (`/admin/financial/invoices`), Active Subscriptions (`/admin/subscriptions/active`), Pending Payments (`/admin/subscriptions/pending`), and Referral workbenches (`/admin/referrals/inbound` & `/outbound`), verifying patient name links open in a new tab.

**Acceptance Scenarios**:
1. **Given** `SalesInvoicesTable`, **When** an invoice row contains a linked patient ID, **Then** the patient name renders as a `PatientProfileLink` opening in a new tab.
2. **Given** `ActiveSubscriptionsLedgerView` and `PendingPaymentsQueueView`, **When** viewing subscription records, **Then** the patient name renders as a `PatientProfileLink` opening in a new tab.
3. **Given** `InboundTriageWorkbenchView` and `OutboundReferralsLedgerView`, **When** viewing referral cases, **Then** the patient name renders as a `PatientProfileLink` opening in a new tab.
4. **Given** `PatientDirectoryTable`, **When** viewing the patient directory list, **Then** the patient name is wrapped in `PatientProfileLink` so clicking it opens their profile in a new tab without interfering with row click behavior.

---

## Requirements & Constraints

1. **Constitutional Alignment**:
   - **Principle I (Fail Loud)**: Missing or invalid `patientId` must not silently link to `#` or undefined routes; it must fail or cleanly render unlinked text with an explanatory log/warning if the patient is unlinked.
   - **Principle II (No Hardcoded Values)**: All profile route URLs must be generated through `PATIENT_PROFILE_CONFIG.routes.profile(patientId)` in `src/config/patient-profile.ts`.
   - **Principle V (SOLID & View-Component Separation)**: `PatientProfileLink` is a pure reusable UI widget in `src/components/admin/` with no coupling to specific screen stores or server actions.
   - **Security**: Must enforce `target="_blank"` with `rel="noopener noreferrer"` to prevent tab-nabbing vulnerabilities.
   - **Event Propagation**: Must include built-in `stopPropagation` to prevent table row clicks, accordions, or drawer triggers from firing simultaneously.
