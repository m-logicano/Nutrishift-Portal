# Research & Technical Decisions: Patient Assessment & Customer Registration System

**Feature**: `049-patient-assessment-system`  
**Date**: 2026-11-11  
**Status**: Completed (Phase 0)

---

## 1. Research Topics & Resolution

### Topic 1: Single Entry Point on Zite & Conflict Elimination

- **Context**: 
  - On the marketing site (Zite), visitors had access to two uncoordinated forms: the Customer Registration / Lead Request Form and the Clinical Assessment Form (Fillout `evu5SnvQzaus`).
  - Visitors routinely filled the Assessment Survey before registering as a Customer. This caused critical problems:
    1. The survey contained unverified, free-text demographic entries in Step 1.
    2. Submissions arrived without an ERPNext `Customer` billing account or verified contact phone.
    3. Auto-provisioning created duplicate or orphaned `Patient` records.
    4. When the person subsequently registered on the portal, a second patient record was created, splitting their clinical chart and invoices.
- **Decision**: **Establish the Customer Registration Form as the SOLE Entry Point on Zite**:
  - Remove all public, unauthenticated links to the clinical assessment survey on Zite and external landing pages.
  - Every visitor enters the Nutrishift ecosystem via the **Customer Registration Form**.
  - The Clinical Assessment survey is **strictly an authenticated, appointment-linked tool**: it is only dispatched *after* an appointment is booked, with verified URL parameters (`code`, `appointment`, `phone`).
- **Rationale**: Completely eradicates identity collisions, prevents phantom patient generation, and guarantees that every assessment maps to an existing, verified patient profile.

---

### Topic 2: Customer vs. Patient Entity Decoupling in ERPNext & Portal Session

- **Context**:
  - In the current codebase (`syncMemberWithERPNext` and `createERPNextUserWithPassword`), every registration automatically created both an ERPNext `Customer` AND an ERPNext `Patient`.
  - Furthermore, `/api/portal/library/[itemCode]/access` and `src/app/page.tsx` required `patientId` to even grant access to free books or portal views.
  - This is an anti-pattern: a visitor registering to read a free digital guide or inquire about packages is a **Customer / Lead**, not a clinical **Patient**.
- **Decision**: **Decouple Customer and Patient across Data & Access Layers**:
  1. *Registration Layer*: `/api/auth/register` creates `Lead`, `Customer`, and `Ghost Member`. It does NOT create an ERPNext `Patient` DocType immediately.
  2. *Session Layer*: User session token holds `role: 'Customer'`, `customer_id: 'CUST-XXXXX'`, and `patient_id: null`.
  3. *Portal View*: For users with `patient_id: null`, the portal presents the **Customer Hub**:
     - Instant banner to read Free Books / Member Guides on Ghost CMS.
     - Store of packages & digital products.
     - "Book a Consultation / Register as Patient" CTA.
  4. *Patient Activation*: When booking an appointment or clicking "Register as Patient", the customer provides clinical intake data (DOB, sex, medical notes, or dependent info). An ERPNext `Patient` record is created with `customer = customer.name` (`1 Customer : N Patients`).
- **Rationale**: Eliminates medical record clutter, aligns with standard healthcare CRM patterns, and enables multiple family patients under one customer billing account.

---

### Topic 3: Ghost CMS Member Provisioning & SSO for Free Digital Products

- **Context**:
  - Nutrishift hosts educational content, articles, and free digital books (e.g. nutrition guides, habit trackers) on Ghost CMS.
  - Registered customers must be able to access member-only pages on Ghost CMS without creating a separate password.
- **Decision**: **Automated Ghost Provisioning + Magic SSO Sign-In**:
  1. *Provisioning*: When a user registers via `/api/auth/register`, `findOrCreateGhostMember()` provisions a Ghost member with labels `['Portal-User', 'Free-Member', country]`.
  2. *Single Sign-On*: The Portal provides a direct "Read Free Digital Books" link pointing to `/api/portal/sso/ghost`.
  3. *Mechanism*: The route calls `buildGhostSSOUrl(user.email, user.name, '/free-books/')` using the official Ghost Admin API `members/:id/signin_urls/` endpoint, and redirects the browser with an authenticated member session on the Ghost domain.
- **Rationale**: Delivers a frictionless user experience with zero password friction while maintaining Ghost CMS as the content publishing engine.

---

### Topic 4: Post-Appointment Assessment Link Dispatch & Zero-Conflict Ingestion

- **Context**:
  - How to deliver the assessment survey to the patient such that when they submit it, the system matches their profile with 100% confidence?
- **Decision**: **Automated Event-Driven Dispatch with Signed URL Parameters**:
  1. *Trigger*: When a clinical appointment is scheduled in ERPNext (`appointment.scheduled` domain event), the communications engine dispatches an assessment invitation (WhatsApp message, SMS, and Email).
  2. *Personalized URL Generation*: The URL is constructed using verified patient data:
     ```text
     https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-00123&phone=01012345678&name=Ahmed%20Mohamed&appointment=APT-2026-0042
     ```
  3. *Locked Demographic Bridge*: In the Fillout form configuration (`evu5SnvQzaus.config.ts`), Step 1 fields are mapped to these URL parameters and marked read-only / hidden.
  4. *Ingestion Resolution*: When the webhook arrives at `/api/webhooks/assessments`, the `resolvePatientIdentity` service checks `code` first. Since `PAT-00123` is verified, it resolves immediately (`RESOLVED_EXACT_CODE`).
  5. *Persistence*: The assessment is attached to `Patient: PAT-00123` and `Appointment: APT-2026-0042`. Vitals sync to `Vital Signs`, and 6 clinical sections are stored into `Patient Assessment`.
- **Rationale**: Guarantees 100% automated matching with zero ambiguity. The patient never has to re-type their code or worry about spelling errors.

---

### Topic 5: ERPNext Digital Product & Clinical Asset Governance (Downloadable vs. View-Only)

- **Context**:
  - Nutrishift delivers two categories of digital assets:
    1. *Clinical Documents* (Diet Plans, Lab Tests, InBody Scans) attached to `Patient`.
    2. *Digital Store Products* (PDF Guides, Interactive E-books) purchased by or assigned to `Customer`.
  - Clinic management needs the ability to:
    - Assign or revoke digital products directly in ERPNext without creating artificial sales invoices.
    - Control whether a file or book can be downloaded as a PDF file or only viewed inline in the browser viewer.
- **Decision**:
  1. *Clinical File Download Control*:
     - Augment ERPNext `File` DocType with custom field: `custom_allow_download` (`Check`: 0 or 1, default 0).
     - When staff uploads or edits a clinical file (e.g. Diet Plan) in ERPNext Desk or Portal Document Vault, they choose:
       - `Allow Download = 0`: Patient can only view the document in the portal viewer (`action=view`). Direct file download requests (`action=download`) return `403 Forbidden`.
       - `Allow Download = 1`: Patient can download the binary file (`action=download`, `Content-Disposition: attachment`).
  2. *Direct Digital Product Assignment*:
     - Create a custom child table in ERPNext: `custom_assigned_digital_products` on `Customer` (and mirrored on `Patient`):
       - `item_code`: Link to `Item` (must have `custom_is_digital_product = 1`).
       - `assigned_date`: Date.
       - `valid_until`: Date (optional expiry).
       - `allow_download`: Check (0 = interactive web view only, 1 = PDF download permitted).
       - `assigned_by`: Link to `User`.
     - In `getCustomerPurchasedItems()`, query both Paid Sales Invoices AND active records in `custom_assigned_digital_products`.
- **Rationale**: Gives management fine-grained control over document distribution, protects proprietary diet methodologies, and allows manual customer promotions/grants.

---

### Topic 6: 4-Layer `Patient Assessment` Schema Design in ERPNext

- **Context**: The Primary Assessment survey contains ~70 questions across 6 clinical steps.
- **Decision**: **Hybrid Section-Level JSON DocType Architecture (4 Layers)**:
  1. *Layer 1 (Indexed Metadata)*: `name`, `patient`, `customer`, `appointment`, `mobile_no`, `assessment_name`, `assessment_date`, `status`, `external_submission_id`.
  2. *Layer 2 (Extracted Clinical Vitals & Flags)*: `weight_kg`, `height_cm`, `bmi`, `age`, `gender`, `has_chronic_diseases`, `has_medications`, `has_allergies`, `is_pregnant_or_lactating`.
  3. *Layer 3 (6 Discrete Section JSON Fields)*:
     - `personal_history_json`
     - `family_history_json`
     - `medical_history_json`
     - `food_preferences_json`
     - `dietary_habits_json`
     - `obesity_activity_json`
  4. *Layer 4 (Verbatim Raw Body)*: `raw_payload_json`.
- **Rationale**:
  - Vitals sync automatically to ERPNext standard `Vital Signs` DocType.
  - Section JSON fields allow clean, modular UI cards without parsing huge payloads on each render.
  - Changes to survey questions never require database schema migrations.

---

### Topic 7: Arabic Name Normalization & 3-Tier Identity Resolution Hierarchy

- **Context**: Egyptian Arabic names contain frequent orthographic variations (Alef variants, Taa Marbuta vs Haa, Yaa vs Alef Maqsura).
- **Decision**: **3-Tier Deterministic Resolution Hierarchy**:
  1. *Tier 1 (Exact Code)*: If URL parameter `code` or `patient_id` matches an ERPNext Patient record, resolve immediately (`RESOLVED_EXACT_CODE`).
  2. *Tier 2 (Phone + First-Name Match)*: Normalize phone digits. If 1 patient matches and normalized first name matches, resolve (`RESOLVED_PHONE_AND_NAME`). If >1 patients share the phone (family account), scan the family tree by first name (`RESOLVED_FAMILY_MEMBER`).
  3. *Tier 3 (Conflict Guard)*: If phone exists but name does not match any candidate, or if phone is completely unknown, flag `IDENTITY_CONFLICT` with status `'Conflict'` and queue for staff review.
- **Rationale**: Prevents data bleed between family members while handling >95% of common spelling variations automatically.

---

### Topic 8: Cross-Validation Integrity, Tamper-Resistance & Cancellation Safety

- **Context**: 
  - Malicious or accidental modification of URL query parameters (`code` vs `appointment`) could attach clinical data to an unrelated patient.
  - An appointment could be cancelled before an assessment survey is completed and submitted.
- **Decision**: **Multi-Key Cross-Referencing & Appointment State Guard**:
  1. *Cross-Validation*: When both `code` and `appointment` arrive in the webhook payload, the resolver verifies in ERPNext that `appointment.patient === code`. If mismatched, it strictly classifies the submission as `CONFLICT_TAMPERED` (`CODE_APPOINTMENT_MISMATCH`) and prevents automatic ingestion into the clinical chart.
  2. *Appointment State Verification*: The pipeline checks that the linked appointment is in an active status (`Scheduled`, `Confirmed`, `Open`). If cancelled, it records the assessment as `CONFLICT_CANCELLED` (`APPOINTMENT_CANCELLED`) and sends an administrative alert.
- **Rationale**: Guarantees zero clinical record pollution under parameter manipulation or asynchronous booking changes.

---

### Topic 9: Auth Hygiene, Strict TypeScript Typing & SRP Service Decomposition

- **Context**:
  - Legacy `erpnext-login.ts` permitted authentication if a record merely existed without password verification (a critical vulnerability).
  - Hardcoded developer name string was used as a fallback `patient_id`.
  - NextAuth session callback used `as any` casts, violating Constitution Principle VI.
  - `syncMemberWithERPNext` was a 150-line God Function handling Customer, Patient, Address, and Insurance all at once.
- **Decision**:
  1. *Eliminate Insecure Fallback*: Authenticate solely via verified Frappe Desk credentials or verified tokens; return null immediately if invalid.
  2. *Module Augmentation for NextAuth*: Define `CustomerSession` alongside `PatientSession` and `StaffSession` in `src/types/next-auth.d.ts` with complete type definitions, removing all `as any` casts.
  3. *Decomposed Gateway Pattern*: Decompose `syncMemberWithERPNext` into dedicated, single-responsibility functions:
     - `createOrFindCustomer()` in `erpnext-customer.gateway.ts`
     - `createPatientForCustomer()` in `erpnext-patient.gateway.ts` (invoked only upon explicit patient registration)
     - `syncCustomerAddress()` in `erpnext-address.gateway.ts`
- **Rationale**: Closes security holes, adheres to strict typing, and satisfies SOLID Single Responsibility principles.

---

### Topic 10: Admin Reception Family Member Quick Registration & Customer Re-use Architecture

- **Context**:
  In a clinical pediatric/family nutrition practice, parents frequently book appointments for children or spouses at the reception desk. When the receptionist creates a walk-in patient, standard behavior creates both a new Customer and a new Patient in ERPNext. If the parent already has an account, this creates unwanted billing fragmentation: invoices for the child cannot be aggregated under the parent's ledger, and the parent cannot view or manage family appointments in their portal.
- **Problem**:
  How to empower receptionists to link a new walk-in patient as a family member to an existing Customer/Patient account in under 3 seconds without adding cognitive load or friction?
- **Decision**:
  1. *Inline Progressive Disclosure Toggle*: Add a single checkbox `[ ] تابع لحساب عائلي موجود؟ (Part of an existing family account?)` in `QuickPatientCreateDialog` and `QuickAppointmentDialog`.
  2. *Interactive Primary Account Combobox*:
     - When checked, the dialog dynamically renders a search input with debounce (300ms) to search existing patients/customers by phone or name via `searchPatientsAction`.
     - Selecting a primary account renders a compact badge with Primary Name, Patient ID (`PAT-XXX`), Customer ID (`CUST-YYY`), and Phone Number.
  3. *Family Relationship Enum*:
     - Provide quick role selection: `Child (ابن/ابنة)`, `Spouse (زوج/زوجة)`, `Parent (والد/والدة)`, `Other (تابع آخر)`.
     - Automatically default to `Child` if calculated age is under 18.
  4. *Contact & Address Inheritance*:
     - If the family member does not have their own phone (e.g., child), the form automatically inherits the primary account holder's phone and address.
  5. *Transactional Backend Guarantee*:
     - `createWalkInPatientAction` checks `isFamilyMember`.
     - If `true`, it validates that `primaryCustomerId` is non-empty (Failing Loudly per Constitution Principle I).
     - It bypasses `Customer` creation entirely and calls `createPatient` with `customer = primaryCustomerId`, `custom_family_role = familyRole`, and `custom_primary_patient = primaryPatientId`.
- **Alternatives Considered**:
  - *Separate "Family Member" modal*: Rejected because receptionists need to book quickly while the patient is standing at the desk. Having to open a separate "Create Family Member" screen creates high friction.
  - *Post-creation linking*: Rejected because creating a separate Customer first and then merging later causes orphaned customer accounts in ERPNext and complicates MariaDB Sales Invoices.
- **Rationale**: Provides zero-friction reception workflow, preserves the 1 Customer : N Patients invariant, and ensures all financial transactions roll up cleanly to the primary account.
