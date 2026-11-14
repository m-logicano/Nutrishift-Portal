# Feature Specification: Patient Assessment System (049-patient-assessment-system)

**Feature Branch**: `049-patient-assessment-system`  
**Feature Number**: `049`  
**Created**: 2026-11-11  
**Status**: Ready for Implementation Planning  
**Input**: Comprehensive Patient Assessment Ingestion with Two-Tier Form Deduplication, Zite Direct Google Sheets Integration, Centralized Identity Resolution, Dynamic Vitals, Family Trees, and Unlinked Assessment Queuing.

---

## 1. Executive Summary & Problem Statement

Nutrishift operates a multi-platform patient onboarding pipeline:
1. **Tier 1 (Customer Registration & Lead Capture)**: Zite forms capture customer inquiries directly into Google Spreadsheet `13rsBLWU_1ZMMPcZaj8oPRc-y0LAvmo4JGnjpT3MiVr8` across two synchronized sheets:
   - `all-leads`: Captures initial inquiries and lead requests.
   - `Nutrishift-Customers`: Master customer ledger with `LeadStatus` (`New`, `Contacted`, `Registered`, `Active_Client`, `Lost`), creating verified `Customer` and `Patient` records (`PAT-XXXXX`). Direct Zite automation is used—**no n8n workflow dependency required**.
2. **Tier 2 (Clinical Assessment Surveys)**: Fillout form `evu5SnvQzaus` captures clinical medical and nutritional history (~70 questions across 6 clinical steps).

### Core Problems Resolved:
1. **Redundant Field Duplication & Data Drift**: Step 1 previously asked for Email, Job, Marital Status, and Work Nature again. These are pruned. Only the essential identification bridge fields are retained: **Code** (`cak1eFkvnM6bHomhVbxaUF`), **Phone** (`uLGaRgaWL9N6MuwWLSoddE`), and **Name** (`epUeujBqgnAPFFc3mQGyJk`), plus **Age** and **Gender** for clinical nutrition formulas. Master contact info is strictly preserved from Tier 1 and never overwritten by assessment form entries.
2. **Unregistered Patients Causing Dirty Data**: When a visitor fills an assessment survey before registering in Tier 1, naive auto-provisioning creates orphaned patients missing Customer billing associations. In accordance with user Decision B, unlinked submissions are held in `status: 'Conflict'` (`UNREGISTERED_PATIENT`).
3. **Identity Resolution Flaws**: Naive phone matching causes collisions between family members sharing a phone, fails on recycled SIM cards, and mishandles Arabic name spelling variations.
4. **Current In-Progress State**: Preliminary stubs exist in `src/app/admin/online-care/assessments/` and `src/actions/online-care.ts`, but lack clean domain-application-infrastructure separation, conflict handling, and dynamic vitals extraction.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Webhook Ingestion & Idempotent Reception (Priority: P1) 🎯 MVP

As an external form platform (Fillout/Tally) submitting an assessment survey,  
I want the webhook endpoint `/api/webhooks/assessments` to verify the submission, check idempotency by `submissionId`, extract vitals dynamically, and record the assessment,  
So that no duplicate records are created upon network retries and the response returns within 2 seconds.

**Independent Test**: Send simulated Fillout webhook payload with `submissionId: "sub_test_001"` twice.
- First call: Returns HTTP 200 with new assessment ID and records ERPNext `Patient Assessment`.
- Second call: Returns HTTP 200 acknowledging duplicate submission without writing duplicates to ERPNext or Vital Signs.

---

### User Story 2 - Centralized 3-Tier Identity Resolution (Priority: P1) 🎯 MVP

As the clinical administration system,  
I want incoming assessments to be matched against patients using a 3-tier resolution strategy (Code → Phone + Arabic-Normalized Name → Conflict),  
So that registered patients are automatically linked, family members are identified, and ambiguous matches are safely held for review.

**Independent Test**:
- Submit with valid `code: "PAT-00100"` → auto-links to PAT-00100 (`RESOLVED_EXACT_CODE`).
- Submit with phone `01012345678` and name "احمد محمد" matching existing patient "أحمد محمد" → auto-links (`RESOLVED_PHONE_AND_NAME`).
- Submit with phone `01012345678` and name "سارة محمود" where organization policy is `flag_conflict` → queues with `status: 'Conflict'` and `IDENTITY_CONFLICT`.

---

### User Story 3 - Unregistered / Tier 2 Submission Queuing (Priority: P1)

As a clinic receptionist and dietitian,  
When an assessment is submitted by someone who has not registered as a patient in our portal,  
I want the assessment to be stored with `status: 'Conflict'` and `patient: null`, queued in `/admin/online-care/assessments?status=conflict`,  
So that we do NOT create phantom/duplicate patient records before their official registration is confirmed.

**Independent Test**: Submit a webhook payload with unknown phone `01099999999` and no `code`. Verify:
- Assessment record is created in ERPNext with `status: 'Conflict'`.
- `patient` link field remains empty.
- Displays in the Conflict Review Queue with conflict reason `UNREGISTERED_PATIENT`.

---

### User Story 4 - 6-Section JSON DocType & Dynamic Vitals Extraction (Priority: P2)

As a clinical dietitian reviewing a patient file,  
I want the assessment stored across 6 dedicated clinical JSON fields in ERPNext (`personal_history_json`, `family_history_json`, `medical_history_json`, `food_preferences_json`, `dietary_habits_json`, `obesity_activity_json`) and quantitative vitals auto-synced to ERPNext `Vital Signs`,  
So that key metrics (Weight, Height, BMI) are plotted on growth charts and detailed lifestyle answers are cleanly rendered in section cards.

**Independent Test**: Ingest payload from form `evu5SnvQzaus` with `weight = 82` and `height = 174`. Verify:
- ERPNext `Vital Signs` created with weight=82, height=174, bmi=27.1.
- `Patient Assessment` record contains valid JSON across all 6 section fields matching the form steps.

---

### User Story 5 - Conflict Resolution & Family Tree Management (Priority: P2)

As a clinic staff member,  
I want a visual `ConflictResolutionDialog` in `/admin/online-care/assessments` allowing me to resolve identity conflicts via 4 explicit actions (Link to Patient, Create as Family Member, Create New Patient, or Fix Phone Typo),  
So that no assessment remains stranded in limbo and family relationships (1 Customer : N Patients) are formally established.

**Independent Test**: Open an assessment flagged with `status: 'Conflict'`. Select "Create as Family Member under Customer C-001". Verify:
- New Patient created with `customer = 'C-001'`, `custom_family_role = 'child'`, `custom_primary_patient = 'PAT-00100'`.
- Assessment status transitions to `'Submitted'` and links to the new patient.

---

### User Story 6 - Admin Reception Family Account Toggle & Direct Child Linking (Priority: P2)

As a clinic receptionist in the appointment booking desk,  
When registering a new walk-in patient who is a child, spouse, or dependent of an existing client,  
I want a simple toggle `[ ] تابع لحساب عائلي موجود؟ (Part of an existing family account?)` in `QuickPatientCreateDialog` and `QuickAppointmentDialog`,  
So that I can search and link the new patient to their parent Customer/Patient without creating an unwanted, duplicate ERPNext Customer billing account.

**Independent Test**:
1. In `QuickPatientCreateDialog`, enter child name "يوسف أحمد", age 8, gender Male.
2. Check `[x] تابع لحساب عائلي موجود؟`.
3. Search for mother by phone `01012345678` or name "سارة أحمد", select primary account `PAT-00100` (`CUST-0020`).
4. Select family role `Child`.
5. Submit form → verify new Patient `PAT-00101` is created with:
   - `customer = 'CUST-0020'` (reuses parent customer, zero new customer created)
   - `custom_family_role = 'Child'`
   - `custom_primary_patient = 'PAT-00100'`
   - Appointment books successfully under `PAT-00101` and bills to `CUST-0020`.

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Implement `/api/webhooks/assessments/route.ts` supporting HMAC signature (`x-fillout-signature`) and URL secret fallback (`?secret=...`).
- **FR-002**: Enforce Redis-backed idempotency lock (`acquireIdempotencyLock`) on `external_submission_id` with 24-hour TTL.
- **FR-003**: Create `src/modules/patients/domain/arabic-name-normalizer.ts` normalizing alef forms (أ/إ/آ/ٱ → ا), taa marbuta (ة → ه), yaa (ى → ي), and stripping honorific prefixes.
- **FR-004**: Create `src/modules/patients/application/resolve-patient-identity.ts` implementing the 3-tier hierarchy:
  1. Tier 1: Patient ID / Code lookup.
  2. Tier 2: Normalized Phone search + Arabic first-name matching across Customer's patient tree.
  3. Tier 3: Conflict classification (Unregistered patient, Name mismatch, Multi-patient ambiguity).
- **FR-005**: Provide `OrganizationIdentityPolicy` configuration in `src/config/organization.ts` defaulting to `flag_conflict` for unmatched phones and names.
- **FR-006**: Ingest submissions into ERPNext custom DocType `Patient Assessment` structured into:
  - Indexed meta (name, patient, mobile_no, assessment_date, external_submission_id, status).
  - Extracted vitals (weight_kg, height_cm, bmi, age, gender).
  - 6 Section JSON fields (`personal_history_json`, `family_history_json`, `medical_history_json`, `food_preferences_json`, `dietary_habits_json`, `obesity_activity_json`).
  - Raw verbatim payload (`raw_payload_json`).
- **FR-007**: When `patient` is resolved and valid vitals exist, auto-create ERPNext `Vital Signs` document via `recordPatientVitalSigns()`.
- **FR-008**: Provide declarative form config `src/config/forms/evu5SnvQzaus.config.ts`:
  - Retain strictly: Code (`cak1eFkvnM6bHomhVbxaUF`), Phone (`uLGaRgaWL9N6MuwWLSoddE`), Name (`epUeujBqgnAPFFc3mQGyJk`), Age (`qg1B5gzqfYsoYd3uQFMup1`), and Gender (`q_gender`).
  - Mark Email, Job, Marital Status, and Work Nature as omitted/ignored to prevent double entry and data conflicts.
- **FR-009**: Implement Server Action `resolveAssessmentConflictAction` enabling reception/dietitians to resolve queued conflicts.
- **FR-010**: Support Family Members via ERPNext custom fields `custom_family_role` and `custom_primary_patient` under a shared `Customer`.
- **FR-011**: Maintain synchronized Customer ledger in Google Sheets (`Nutrishift-Customers` in `13rsBLWU_1ZMMPcZaj8oPRc-y0LAvmo4JGnjpT3MiVr8`) populated directly from Zite customer registration.
- **FR-012**: In `QuickPatientCreateDialog` and `QuickAppointmentDialog`, provide `isFamilyMember` toggle. When checked, the receptionist selects an existing primary Patient/Customer and selects a role (`Child`, `Spouse`, `Parent`, `Other`). `createWalkInPatientAction` links the new Patient directly to `primaryCustomerId` with `custom_family_role` and `custom_primary_patient`, completely skipping creation of a new ERPNext `Customer`.

---

## 4. Current App Progress & Gap Analysis

| Component | Current State in App | Target State in Spec 049 |
|---|---|---|
| **Patient Identity Resolution** | Ad-hoc phone query in `public-booking.ts` and `services.ts` | Centralized `src/modules/patients/` with 3-tier resolver, family tree support, and Arabic normalizer |
| **Assessment Ingestion** | Ad-hoc `upsertPatientAssessmentDoc` in `src/lib/erpnext/assessments.ts` with hardcoded vitals | Clean Architecture module `src/modules/assessments/` with declarative config-driven vitals extraction |
| **Assessment Audit UI** | `AssessmentAuditView.tsx` shows only Submitted & Approved tabs | Add `Conflict` tab with badge count and launch `ConflictResolutionDialog` |
| **Assessment Detail View** | `AssessmentPreviewDrawer.tsx` renders raw key-value pairs | Modular 6-section viewer cards + clinical indicators badge bar |
| **Tier 1 Customer Ledger** | Raw `all-leads` sheet only | Dedicated `Nutrishift-Customers` sheet linking customer codes to lead status |
| **Form Config** | None (hardcoded field IDs in route) | Centralized `src/config/forms/evu5SnvQzaus.config.ts` with field pruning |

---

## 5. Success Criteria *(mandatory)*

- **SC-001**: Webhook acknowledgment occurs within < 2000ms for 99% of submissions.
- **SC-002**: 100% of duplicate webhook retries are caught idempotently without duplicate records.
- **SC-003**: Zero phantom/unregistered patients created from unverified Tier 2 survey submissions.
- **SC-004**: Vitals (Height, Weight, BMI) are accurately computed and synced to ERPNext `Vital Signs`.
- **SC-005**: 100% test coverage for Arabic name normalization and identity resolution logic.
- **SC-006**: Complete verification gate passes: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- **SC-007**: 100% of family member registrations initiated via the Admin Reception toggle link directly to the existing parent Customer without generating duplicate Customer records.
