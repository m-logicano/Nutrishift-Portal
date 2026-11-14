# Feature Specification: Assessment Forms Settings, Seeded Rules, Internal/External Forms & Directory UX Overhaul

**Feature Branch**: `061-assessment-forms-settings-and-directory-ux`

**Created**: 2026-11-12

**Status**: Draft

**Input**: User description: "1) Improve UI/UX of http://localhost:3001/admin/appointments?tab=directory: replace verbose confirmation badge + menu with compact colored shape/icon + hover tooltip and action popover; remove misleading 'جاهز للإرسال' badge; replace crowded assessment buttons with a single 'نماذج التقييم' button opening a scalable multi-form modal with structured 'Requires Filling' vs 'Completed' cards, progress tracking, and actions (copy URL, send, open, view, assign additional forms). 2) Apply the same assessment modal trigger in both Appointments Directory and Patient Appointments List. 3) Add a dedicated Assessment Forms & Assignment Rules Settings view linked from assessments views and admin settings, allowing dynamic definition of assessment forms, assignment rules, and seeded default data with zero hardcoding. 4) Allow both internal forms (rendered natively in Nutrishift Portal with modern UI components and synced with ERPNext Patient Assessment Templates) and external forms (Fillout, Tally, etc.) in the Forms Catalog without reinventing the wheel."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Compact Confirmation Icon & Quick Action Popover (Priority: P1)

As a clinic receptionist or supervisor viewing the Appointments Directory table, I want the attendance confirmation column to display a compact color-coded icon with a hover tooltip instead of wide text badges and extra inline buttons, while letting me click the icon to open a small action popover to confirm, unconfirm, or cancel the appointment.

**Why this priority**: The directory table currently suffers from horizontal crowding. Condensing confirmation into a compact icon frees screen real estate for patient, timing, service, and workflow controls without losing quick access to confirmation actions.

**Independent Test**: Open the Appointments Directory with a mix of confirmed and unconfirmed appointments; verify each row shows only a compact circular colored icon (`32x32` or equivalent compact target), hovering shows the localized full status text (`Confirmed` / `Pending Confirmation`), and clicking opens a popover offering `تأكيد الموعد` / `إلغاء التأكيد` and `إلغاء الموعد` that persists state and updates the icon immediately.

**Acceptance Scenarios**:

1. **Given** an unconfirmed scheduled appointment in the directory table, **When** the receptionist views the confirmation column, **Then** a compact amber clock circle icon is displayed without `"قيد التأكيد"` or standalone text buttons taking extra width, and hovering/focusing reveals a tooltip stating the appointment is pending confirmation.
2. **Given** a confirmed appointment in the directory table, **When** the receptionist clicks the emerald check circle icon, **Then** a compact popover opens displaying `إلغاء التأكيد` and `إلغاء الموعد`, and selecting `إلغاء التأكيد` updates the appointment and transitions the icon to the amber clock state.
3. **Given** an unconfirmed appointment, **When** the receptionist opens the confirmation popover and selects `تأكيد الموعد`, **Then** the confirmation state persists, a confirmation feedback notice appears, and the icon turns into an emerald checkmark.
4. **Given** a finalized appointment (`Cancelled`, `No-Show`, or `Closed`) where confirmation mutations are disallowed, **When** the receptionist inspects or activates the confirmation indicator, **Then** the icon accurately reflects a non-editable/terminal tooltip and disallowed mutation actions are omitted or disabled cleanly.

---

### User Story 2 - Scalable `"نماذج التقييم"` Progress Button & Modal Across Directory & Patient Profile (Priority: P1)

As a clinic coordinator, receptionist, or practitioner viewing either the Appointments Directory or a Patient's Appointments List, I want crowded inline assessment buttons and the confusing `"جاهز للإرسال"` badge replaced with a single `"نماذج التقييم"` button showing real completion progress (e.g., `1/2`, `2/2 ✓`), opening a structured modal separated into **Requires Filling** and **Completed** cards where I can copy links, open forms, send via WhatsApp, review completed submissions, or assign additional forms.

**Why this priority**: Previously, unhydrated rows falsely rendered `"جاهز للإرسال"` (even on closed visits), three side-by-side buttons cluttered every table row, and the data model could only represent one hardcoded form per appointment. Both core staff workflows (daily directory and patient dossier) need a unified, truthful, multi-form control.

**Independent Test**: Load both the Appointments Directory and a Patient's Profile Appointments List for appointments with (a) 0 forms, (b) mixed pending/sent + completed forms, and (c) all forms completed; confirm `"جاهز للإرسال"` is never rendered from missing data, verify the button displays accurate `completed/total` counts, and open the modal to exercise copy URL, open form, send via WhatsApp, view submission, and assign another form.

**Acceptance Scenarios**:

1. **Given** an appointment in either the Appointments Directory or Patient Appointments List with 1 submitted form and 1 pending/sent form, **When** the page renders, **Then** only a single `"نماذج التقييم"` button with a `1/2` progress badge is rendered in the assessment slot (no inline copy/open/WhatsApp button cluster and no `"جاهز للإرسال"` badge).
2. **Given** a staff member clicks `"نماذج التقييم"`, **When** the modal opens, **Then** it displays patient and appointment header metadata, overall completion progress, a **"نماذج بانتظار التعبئة" (Requires Filling)** card section, and a **"النماذج المكتملة" (Completed)** card section.
3. **Given** an unsubmitted form card inside the **Requires Filling** section, **When** staff inspects its status and actions, **Then** it displays the truthful dispatch status (`لم يُرسل بعد`, `تم الإرسال`, `تعذر الإرسال`, `إرسال جزئي`, or `لا توجد قناة إرسال`), a working **نسخ الرابط** action, an **فتح الاستمارة** link parameterized specifically for that `(appointment, patient, form)` (pointing to external URL or native portal route depending on form kind), and an **إرسال عبر واتساب / إعادة الإرسال** button that dispatches only that form and updates the card's status in place.
4. **Given** a completed form card inside the **Completed** section, **When** staff clicks **عرض التقييم / مراجعة**, **Then** staff navigates directly to that specific submitted assessment record's clinical review page.
5. **Given** an open appointment modal and active assessment forms in the catalog not yet attached to that appointment, **When** staff selects an additional form and clicks assign (optionally triggering immediate WhatsApp send), **Then** the newly assigned form immediately appears under **Requires Filling**, the button counter increments (e.g., from `1/1` to `1/2`), and closing/reopening the modal retains the newly assigned form.

---

### User Story 3 - Dedicated Forms Catalog & Assignment Rules Settings (Priority: P1)

As a clinic administrator, I want a dedicated Assessments Settings section reachable both from the Assessments views (`Online Care` and `Clinic Care`) and from Admin Settings, where I can manage available assessment forms (both external third-party forms and native internal portal forms) and configure assignment rules without code changes.

**Why this priority**: Supporting multiple assessments cleanly requires admins to register new forms (external form IDs or internal schemas, localized titles, base URLs, URL parameter keys, schema adapter types) and control assignment rules (by service, service category, modality, or global default) dynamically rather than editing source code.

**Independent Test**: Navigate to the Assessment Settings page from the header link on Online Care / Clinic Care Assessments and via Admin Settings navigation; create a new form definition (testing both external Fillout/Tally and internal native form modes), create/update an assignment rule binding that form to a specific service type or modality, toggle activation states, and verify bookings and manual assignment pick up the configuration immediately.

**Acceptance Scenarios**:

1. **Given** an administrator on `/admin/online-care/assessments` or `/admin/clinic-care/assessments`, **When** they view the page header, **Then** a prominent link/button opens the dedicated Assessments Settings nested route.
2. **Given** an administrator opens Assessment Settings, **When** viewing **Forms Catalog**, **Then** they can view seeded and custom forms, create a new form specifying its kind (`external` or `internal`), Arabic/English titles, platform (`fillout`, `tally`, or `internal`), base URL, query parameter mapping keys, schema parser mode, repeatable flag, and active toggle.
3. **Given** an administrator creates an **Internal Form**, **When** configuring the form, **Then** they can link it to an existing ERPNext `Patient Assessment Template` (importing parameters as form fields) or configure custom questions (text, number, choice, scale, date), saving a structured schema rendered natively in the portal without external provider dependencies.
4. **Given** an administrator opens the **Assignment Rules** section inside Assessment Settings, **When** creating or editing a rule, **Then** they can select the target form, assignment mode (`auto_on_booking`, `auto_attach_manual_send`, or `manual_only`), match scope (`all_appointments`, `service_type`, `service_id`, `appointment_modality`, or `appointment_type`), match value, evaluation priority, delivery channels, and active status.
5. **Given** an administrator enters invalid input (such as a malformed base URL, missing required localized title, or unknown form ID reference in a rule), **When** submitting the form, **Then** the system rejects the operation immediately with a clear validation error without silent fallback or partial corruption.

---

### User Story 4 - Native Internal Forms Engine & ERPNext Template Integration (Priority: P2)

As a patient or clinic staff member opening an internal assessment form link, I want the form to render natively within the Nutrishift Portal using modern, accessible, responsive Arabic UI components (Tailwind CSS, shadcn/ui, Radix, React Hook Form), validate my answers with Zod, persist to the assessment ledger, and sync automatically to ERPNext's `Patient Assessment` record without manual double-entry.

**Why this priority**: Avoids vendor lock-in to external tools like Fillout, provides a consistent branded patient experience, and leverages ERPNext's existing `Patient Assessment Template` features without reinventing clinical template structures.

**Independent Test**: Create an internal assessment form bound to an ERPNext `Patient Assessment Template`; open its personalized link (`/portal/assessments/[formId]?code=PAT-001&appointment=APT-001`); fill in answers using the native UI; submit; verify submission persists in MariaDB `patient_assessments`, marks the appointment dispatch completed in the directory modal, and projects a `Patient Assessment` document to ERPNext with matching readings.

**Acceptance Scenarios**:

1. **Given** a personalized link for an internal form (`/portal/assessments/[formId]?code=...&appointment=...`), **When** the patient opens the page on mobile or desktop, **Then** a modern RTL Arabic form renders using Nutrishift's design system with progress indicators, field validations, and clear question sections.
2. **Given** an incomplete submission with missing required fields, **When** the patient clicks submit, **Then** inline field error messages appear via `react-hook-form` + `zod` without losing any previously entered answers.
3. **Given** a valid internal form submission, **When** submitted, **Then** the response is stored in `patient_assessments`, the appointment's dispatch transitions to `Completed` (`submitted_assessment_id` linked), and the projector syncs a `Patient Assessment` record to ERPNext with individual reading rows mapped to the assessment template.

---

### User Story 5 - Seeded Defaults, Booking Auto-Assignment & Multi-Form Webhook Scoping (Priority: P2)

As the clinic portal system, when an administrator initializes platform defaults or books a new appointment or receives an external form webhook submission, I want default assessment form metadata and assignment rules to be seeded automatically, appointments to receive all matching assigned forms, and incoming webhook submissions to link accurately to the matching `(appointmentId, formId)` entry.

**Why this priority**: Without seeded baseline data, multi-form rule resolution, and composite `(appointmentId, formId)` persistence, existing clinical flows would regress or fail to connect submitted forms to their specific card in the new modal.

**Independent Test**: Run the idempotent platform seed routine on an empty/upgraded database and verify default form (`evu5SnvQzaus`) and starter assignment rules exist without duplicating on re-run; book a new appointment matching rules and confirm multiple assigned dispatches persist and auto-send according to each rule's mode; submit a webhook payload for one of multiple assigned forms and verify only that form card moves from **Requires Filling** to **Completed**.

**Acceptance Scenarios**:

1. **Given** a fresh or migrated portal database running the platform seeding command, **When** seeding executes multiple times, **Then** default form definitions and default assignment rules are created idempotently without overwriting manual administrator edits to existing records.
2. **Given** an appointment is booked whose service or modality matches two active rules (one `auto_on_booking`, one `auto_attach_manual_send`), **When** booking completes, **Then** both forms are recorded against the appointment with distinct URLs, only the `auto_on_booking` form triggers automatic invitation delivery, and both appear immediately in `"نماذج التقييم"` (`0/2`).
3. **Given** an appointment has two assigned forms (`Form A` and `Form B`) and the patient submits `Form B`, **When** the assessment webhook ingests the submission, **Then** `Form B` transitions to **Completed** referencing the newly ingested assessment record while `Form A` remains in **Requires Filling** (`1/2`).

### Edge Cases

- **Internal Form submitted without active appointment ID**: Allowed when the form is a general health intake or walk-in questionnaire; patient code matches patient dossier and creates a standalone `patient_assessments` record synced to ERPNext.
- **ERPNext connection unavailable when patient submits internal form**: Form submission persists durably in Portal MariaDB `patient_assessments` with sync status `erpnext_assessment: 'pending'`; background worker or sync projector retries delivery without blocking the patient.
- **No assigned forms match a booked appointment** (e.g., an auxiliary 0-minute item or admins intentionally disable auto rules): Appointment books normally without failing; `"نماذج التقييم"` button renders `0/0` state cleanly, and opening the modal shows an empty **Requires Filling** state with the **Assign Additional Form** selector available.
- **Appointments booked prior to multi-form schema upgrade**: Legacy single-row dispatch records seamlessly conform to `(appointment_id, form_id)` queries; closed historical appointments without any dispatch row render empty/unassigned (`0/0`) or `Completed` (if a linked `patient_assessments` row exists by `appointment_id`), NEVER fabricating `"جاهز للإرسال"`.
- **Same form assigned more than once**: By default, a `(appointment_id, form_id)` pair is unique per appointment; attempting to assign an already-attached form returns a clear duplicate notice rather than overwriting history.
- **Unknown form ID submitted via webhook or URL**: Reject fail-closed/explicitly if the form ID is neither registered in `assessment_forms` nor a registered adapter key.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST render a compact color-coded confirmation icon (`emerald` confirmed check vs. `amber` pending clock) with a localized hover/focus tooltip in the Appointments Directory confirmation column instead of wide status text + inline action button.
- **FR-002**: Clicking the confirmation icon in the Appointments Directory MUST open a compact popover offering context-appropriate confirmation actions (`تأكيد الموعد`, `إلغاء التأكيد`, `إلغاء الموعد`) that execute existing backend mutations, persist changes, and close on selection, `Escape`, or outside click.
- **FR-003**: System MUST remove the `"جاهز للإرسال"` default placeholder state and eliminate the crowded inline assessment action buttons from rows in both `AppointmentsDirectory` and `PatientAppointmentsList`.
- **FR-004**: Both `AppointmentsDirectory` and `PatientAppointmentsList` MUST render a shared `"نماذج التقييم"` trigger button showing accurate server-hydrated progress (`completed / total`) and semantic status styling (`none`, `pending`, `partial`, `completed`).
- **FR-005**: Clicking `"نماذج التقييم"` MUST open a structured modal organized into at least two card sections — **Requires Filling** (`بانتظار التعبئة`) and **Completed** (`المكتملة`) — plus an **Assign Additional Form** control.
- **FR-006**: Each card in **Requires Filling** MUST show form title, platform badge (`داخلي` vs `Fillout / خارجي`), assignment source (`تلقائي` / `يدوي`), explicit truthful dispatch status (`pending` -> `لم يُرسل بعد`, `sent`, `partial`, `skipped_no_provider`, `failed`), last dispatch/error context, and scoped actions: **Copy URL**, **Open Form**, and **Send / Resend via WhatsApp**.
- **FR-007**: Each card in **Completed** MUST show form title, submission timestamp, clinical review status badge, and a direct link to open/review the corresponding submitted assessment record.
- **FR-008**: Staff MUST be able to manually assign any active catalog form to an appointment from inside the modal (with optional immediate WhatsApp send), immediately creating the dispatch tracking row and updating progress counters.
- **FR-009**: Data loading for both Appointments Directory and Patient Appointments Profile MUST batch-hydrate assessment dispatch/submission summaries efficiently without N+1 queries per row.
- **FR-010**: System MUST provide dedicated nested Settings routes under Admin Settings (`Forms Catalog` and `Assignment Rules`) governed by a shared server layout, directly linked from both Online Care and Clinic Care Assessments views and integrated into Admin Settings navigation.
- **FR-011**: Forms Catalog MUST support both **External Forms** (hosted on platforms like Fillout or Tally with URL parameter mapping) and **Internal Forms** (hosted natively on Nutrishift Portal).
- **FR-012**: For Internal Forms, the system MUST support linking to an ERPNext `Patient Assessment Template` (importing parameters and structure) or custom JSON field definitions, rendering natively with `react-hook-form` + `zod` and Nutrishift's modern shadcn/Tailwind UI components.
- **FR-013**: Submitting an Internal Form MUST record the answers in `patient_assessments` in MariaDB and synchronize a `Patient Assessment` record to ERPNext via `erpnextAssessmentSyncProjector`, mapping answers to the corresponding `assessment_template` parameters.
- **FR-014**: Administrators MUST be able to list, create, update, and toggle activation of assessment form definitions (`formId`, `formKind`, localized titles & descriptions, platform, base URL, URL query parameter mapping keys, `erpnextTemplateName`, `formSchemaJson`, schema adapter key, fallback flag, display order) persisted in the portal database.
- **FR-015**: Administrators MUST be able to list, create, update, toggle, prioritize, and delete assessment assignment rules (`formId`, assignment mode, match scope, match value, priority, trigger timing, delivery channels, active flag) persisted in the portal database.
- **FR-016**: All configuration defaults, copy strings, URL builders, and starter seed definitions MUST reside in centralized config/copy modules (zero hardcoded inline strings, URLs, or form IDs in components/actions).
- **FR-017**: Database schema MUST support multiple assessment form dispatches per appointment via composite uniqueness on `(appointment_id, form_id)` while preserving legacy rows without data loss.
- **FR-018**: Booking workflow MUST evaluate active assignment rules in priority order against the booked appointment's attributes, persisting all matched assignments and automatically dispatching those marked `auto_on_booking`.
- **FR-019**: Assessment webhook ingestion MUST resolve form configuration dynamically via database form catalog + schema adapter registry, and link submitted assessments strictly by `(appointment_id, form_id)`.
- **FR-020**: Platform initialization (`seed-platform-defaults`) MUST idempotently seed default assessment form definitions and starter assignment rules cleanly via `INSERT IGNORE` semantics that preserve administrator edits on subsequent runs.
- **FR-021**: All form/rule mutations, manual form assignments, and settings access MUST validate inputs strictly via schema validation, fail loudly on invalid input/storage failure, and enforce staff/admin authorization.

### Key Entities

- **Assessment Form Definition**: Catalog entry defining an intake, follow-up, or clinical questionnaire (`formId`, `formKind`: `external | internal`, localized AR/EN title & description, platform: `fillout | tally | internal`, base URL, query parameter keys, `erpnextTemplateName`, `formSchemaJson`, schema extractor adapter key, active status, sort order, default fallback marker).
- **Internal Form Schema Definition**: Structured JSON specifying sections and fields (`id`, `labelAr`, `labelEn`, `type`: `text | number | textarea | select | radio | checkbox | date | scale`, `required`, `options`, `validationRules`, `erpnextParameterName`).
- **Assessment Assignment Rule**: Dynamic rule linking an active Assessment Form Definition to appointment attributes (`matchScope`: global / service type / catalog service ID / modality / appointment type; `matchValue`; `assignmentMode`: auto-send on booking vs auto-attach without auto-send vs manual catalog option; `priority`; `triggerTiming`; `dispatchChannels`; active status).
- **Appointment Assessment Dispatch (Multi-Form Instance)**: Tracks one specific form instance assigned to an appointment (`appointmentId` + `formId` composite key), personalized URL, assignment provenance (`assignmentSource`, `assignmentRuleId`, `assignedBy`), omnichannel dispatch status, delivery attempt telemetry, and linked submitted assessment record ID.
- **Appointment Assessment Summary**: Lightweight projection attached to appointment list items aggregating `totalForms`, `completedCount`, `pendingCount`, `sentCount`, `failedCount`, and card preview metadata for table/list rendering without full modal payload overhead.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Zero instances of ambiguous `"جاهز للإرسال"` text or multi-button inline assessment toolbars remain in `AppointmentsDirectory` or `PatientAppointmentsList` table rows; horizontal action cell clutter drops from 4+ separate interactive buttons to 1 `"نماذج التقييم"` button (+ workflow status button where applicable) and 1 compact confirmation icon.
- **SC-002**: Directory and patient profile appointment rows render truthful hydrated assessment progress (`0/0`, `0/N`, `K/N`, `N/N ✓`) in 1 batched database query rather than N per-row queries or hardcoded pending fallbacks.
- **SC-003**: Clinic staff can add, send, copy, open, and review multiple distinct assessment forms per appointment inside `"نماذج التقييم"` modal, with webhook submissions updating only the submitted `(appointmentId, formId)` card from **Requires Filling** to **Completed**.
- **SC-004**: Administrators can register an **Internal Form** (bound to an ERPNext `Patient Assessment Template` or custom fields) or an **External Form** (Fillout/Tally), bind it to an appointment scope in Assessment Settings, run booking, and observe automatic assignment and personalized link generation without modifying or redeploying source code.
- **SC-005**: Internal forms render with modern Nutrishift RTL components, validate via Zod, and upon submission, sync cleanly to ERPNext as a `Patient Assessment` record without manual double-entry.
- **SC-006**: Running the platform seeder consecutively (`>= 2` times) yields exact idempotency (zero duplicate forms/rules created and zero unintended overwrites of customized records).
- **SC-007**: Full verification suite (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) passes with zero TypeScript, ESLint, test, or build errors once implemented.

## Assumptions

- ERPNext Healthcare module is provisioned with `Patient Assessment` and `Patient Assessment Template` DocTypes. When an internal form is configured, admins can select an existing template or create a standalone schema.
- For Internal Forms, the patient fills the form natively on Nutrishift Portal at `/portal/assessments/[formId]`, authenticated by patient session or secure token (`?code=...&appointment=...&t=...`).
- External forms (Fillout/Tally) continue to receive patient context via URL parameters and report submissions via webhook.
- Structured clinical vitals/flags parsing continues to use registered code-level field extractors (`fillout_evu5SnvQzaus_v1`), while custom internal forms use `internal_form_v1` and custom external forms default to `generic_qa_v1`.
