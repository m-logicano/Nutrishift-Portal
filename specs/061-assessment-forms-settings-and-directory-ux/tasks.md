# Tasks: Assessment Forms Settings, Seeded Rules, Internal/External Forms & Directory UX Overhaul

**Input**: Design documents from `/specs/061-assessment-forms-settings-and-directory-ux/`  
**Prerequisites**: [plan.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/061-assessment-forms-settings-and-directory-ux/plan.md), [spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/061-assessment-forms-settings-and-directory-ux/spec.md), [research.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/061-assessment-forms-settings-and-directory-ux/research.md), [data-model.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/061-assessment-forms-settings-and-directory-ux/data-model.md), [contracts/assessment-forms-settings.contract.ts](file:///c:/wamp64/www/Nutrishift-Portal/specs/061-assessment-forms-settings-and-directory-ux/contracts/assessment-forms-settings.contract.ts)  
**Tests**: Includes targeted Vitest unit and component tests co-located per repository standards.  
**Organization**: Tasks are grouped by user story to enable independent implementation, testing, and delivery.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`, `US4`, `US5`)
- Exact file paths included in every task description

---

## Phase 1: Setup (Configuration, DDL & Localization)

**Purpose**: Establish database migrations, centralized configuration, and localization dictionaries for multi-form assessments and settings.

- [X] T001 [P] Author MariaDB DDL migration script in `src/server/db/migrations/035-assessment-forms-and-rules.sql` creating `assessment_forms` (`form_id VARCHAR(64) PRIMARY KEY`, `form_kind ENUM('external','internal') NOT NULL DEFAULT 'external'`, `platform ENUM('fillout','tally','internal') NOT NULL`, `title_ar VARCHAR(160) NOT NULL`, `title_en VARCHAR(160) NOT NULL`, `base_url VARCHAR(512) NOT NULL`, `url_params_json JSON NOT NULL`, `erpnext_template_name VARCHAR(140) NULL`, `form_schema_json JSON NULL`, `schema_adapter_key VARCHAR(64) NOT NULL DEFAULT 'generic_qa_v1'`) and `assessment_assignment_rules` (`id VARCHAR(64) PRIMARY KEY`, `form_id VARCHAR(64) NOT NULL`, `rule_name VARCHAR(160) NOT NULL`, `assignment_mode ENUM('auto_on_booking','auto_attach_manual_send','manual_only') NOT NULL`, `match_scope ENUM('all_appointments','service_type','service_id','appointment_modality','appointment_type') NOT NULL`, `match_value VARCHAR(140) NULL`, `priority INT NOT NULL DEFAULT 100`, `trigger_timing ENUM('on_booking','on_check_in','manual') NOT NULL DEFAULT 'on_booking'`, `dispatch_channels_json JSON NOT NULL`), dropping `UNIQUE(appointment_id)` from `appointment_assessment_dispatches` and adding `UNIQUE KEY uq_appt_form (appointment_id, form_id)` + `idx_appt_dispatch_lookup (appointment_id)` + provenance columns (`assignment_source`, `assignment_rule_id`, `assigned_by`).
- [X] T002 [P] Create declarative seed definitions in `src/config/forms/seed-catalog.ts` defining default starter forms (`evu5SnvQzaus` external Fillout form with `code`, `appointment`, `phone`, `name` parameter keys and `fillout_evu5SnvQzaus_v1` adapter, plus baseline internal intake form template) and starter assignment rules (`consultation`, `online_nutrition_program`, `follow_up`, `package_session`).
- [X] T003 [P] Extend copy dictionary in `src/copy/appointments.ts` adding confirmation tooltips (`confirmedTooltip: 'مؤكد — الحضور مؤكد'`, `pendingTooltip: 'قيد التأكيد — بانتظار تأكيد الموعد'`, `terminalTooltip: 'الموعد منتهي / لا يمكن تغيير التأكيد'`) and assessment trigger button labels while preserving exact existing keys (`confirmActionBtn`, `unconfirmActionBtn`, `cancelActionBtn`, `confirmSuccessNotice`, `unconfirmSuccessNotice`) for backward contract compatibility.
- [X] T004 [P] Extend Arabic and English assessment copy dictionaries in `src/copy/assessments.ar.ts` and `src/copy/assessments.en.ts` with modal headers, section titles (`pendingSection`, `completedSection`, `assignSection`), card actions (`copyUrl`, `openForm`, `sendWhatsApp`, `resendWhatsApp`, `viewAssessment`, `copiedNotice`), platform badges (`internalBadge`, `externalBadge`), and truthful dispatch labels (`unsent`, `sent`, `partial`, `noProvider`, `failed`).
- [X] T005 [P] Extend settings copy in `src/copy/settings.ts` with navigation tab entries, section titles, dialog headers, validation notices, and table headers for Assessments Settings (`/admin/settings/assessments`).

---

## Phase 2: Foundational (Repositories, Adapter Registry & Summary Hydration)

**Purpose**: Core data layer, schema adapter registry, and batched summary hydration that MUST be complete before user stories can be implemented.

**⚠️ CRITICAL**: Blocking prerequisite for all user stories.

- [X] T006 Implement domain types, Zod schemas, and internal form field/section definitions in `src/modules/assessments/domain/assessment.types.ts` per `contracts/assessment-forms-settings.contract.ts` (`AssessmentFormDefinition`, `InternalFormSchemaDefinition`, `AssessmentAssignmentRule`, `AppointmentAssessmentSummary`, `AppointmentFormInstanceCard`, `UpsertAssessmentFormInputSchema`, `UpsertAssessmentAssignmentRuleSchema`).
- [X] T007 [P] Implement `MariaDbAssessmentFormCatalogRepository` in `src/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo.ts` implementing `IAssessmentFormCatalogRepository` (`listAll`, `findByFormId`, `upsert`, `setActive`, `seedIgnore`) with Zod parsing and parameterized SQL.
- [X] T008 [P] Implement `MariaDbAssessmentAssignmentRuleRepository` in `src/modules/assessments/infrastructure/repositories/assessment-assignment-rule.repo.ts` implementing `IAssessmentAssignmentRuleRepository` (`listAll`, `findById`, `upsert`, `setActive`, `deleteById`, `seedIgnore`) with priority ordering and fail-loud validations.
- [X] T009 Refactor `MariaDbAssessmentDispatchRepository` in `src/modules/assessments/infrastructure/repositories/assessment-dispatch.repo.ts` to support composite `(appointment_id, form_id)` operations: update `upsertForAppointmentForm`, `markAttemptOutcome`, and `linkSubmission` to accept `formId`, add `findAllByAppointmentId`, `findByAppointmentAndForm`, and implement batched `findSummariesByAppointmentIds(appointmentIds: string[])` computing `totalForms`, `completedCount`, `pendingUnsentCount`, `sentAwaitingCount`, `failedCount`, and `statusTone`.
- [X] T010 [P] Implement `FormSchemaAdapterRegistry` in `src/config/forms/registry.ts` registering `'fillout_evu5SnvQzaus_v1'` (delegating to `evu5SnvQzaus.config.ts`), `'generic_qa_v1'` (generic Q&A webhook parser preserving raw answers), and `'internal_form_v1'` (native portal form parser).
- [X] T011 Implement `AppointmentAssessmentsQueryService` in `src/modules/assessments/application/appointment-assessments-query.service.ts` to build the full modal payload (`AppointmentAssessmentsModalPayload` with grouped `pendingForms`, `completedForms`, and active `assignableForms` from catalog) for a given `appointmentId`.
- [X] T012 Update `getTodayAppointments()` and `getAppointmentsList()` in `src/modules/admin/appointment-desk.ts` to batch-hydrate `assessmentSummary` on `TodayAppointmentItem` via `findSummariesByAppointmentIds` in a single query with zero N+1 overhead.

**Checkpoint**: Foundational repositories, schema adapter registry, and batched appointment summary hydration are functional.

---

## Phase 3: User Story 1 - Compact Confirmation Icon & Quick Action Popover (Priority: P1) 🎯 MVP

**Goal**: Condense the confirmation column in `AppointmentsDirectory.tsx` into a compact circular status icon (emerald check vs. amber clock) with a hover tooltip and an accessible popover offering `تأكيد الموعد`, `إلغاء التأكيد`, and `إلغاء الموعد`.

**Independent Test**: Load `http://localhost:3001/admin/appointments?tab=directory` with scheduled appointments; verify the confirmation column renders a `32x32` circular icon with hover tooltip, and clicking opens a Radix popover menu that triggers confirmation mutations and immediately reflects state changes.

### Tests for User Story 1

- [X] T013 [P] [US1] Create unit test in `test/modules/appointments/confirmation-toggle.test.ts` verifying hover tooltip text, accessible aria-labels, and popover actions (`تأكيد الموعد`, `إلغاء التأكيد`, `إلغاء الموعد`) for confirmed, unconfirmed, and terminal appointment states.

### Implementation for User Story 1

- [X] T014 [US1] Refactor the attendance confirmation column in `src/components/admin/AppointmentsDirectory.tsx` (lines 1065–1132): replace the wide status badge and text buttons with a `32x32` (`w-8 h-8 rounded-full`) circular button displaying emerald `Check` (when Confirmed) or amber `Clock` (when Pending) with hover tooltip (`title` + accessible aria label).
- [X] T015 [US1] Implement an accessible popover in `src/components/admin/AppointmentsDirectory.tsx` using `@radix-ui/react-dropdown-menu` anchored to the confirmation icon, rendering `APPOINTMENTS_COPY[locale].directoryConfirmation.confirmActionBtn` (if unconfirmed), `unconfirmActionBtn` (if confirmed), and `cancelActionBtn` (if non-terminal), with outside-click and `Escape` dismissal invoking `updateConfirmationStatusAction` / `updateAppointmentStatusAction`.

**Checkpoint**: User Story 1 is independently complete and verified. The directory table has regained significant horizontal width.

---

## Phase 4: User Story 2 - Scalable `"نماذج التقييم"` Progress Button & Modal (Priority: P1)

**Goal**: Replace ambiguous `"جاهز للإرسال"` badges and crowded inline assessment buttons across both `AppointmentsDirectory.tsx` and `PatientAppointmentsList.tsx` with a shared `"نماذج التقييم"` progress button opening a structured multi-form modal with **Requires Filling** cards, **Completed** cards, and an **Assign Additional Form** selector.

**Independent Test**: Load both the Appointments Directory and a Patient's Profile page; verify rows display a single `"نماذج التقييم"` button with an accurate progress badge (`0/0`, `0/2`, `1/2`, `2/2 ✓`); open the modal to verify pending cards (with Copy URL, Open Form, and WhatsApp send), completed cards (with review link), and dynamically add an additional form.

### Tests for User Story 2

- [X] T016 [P] [US2] Create component test in `src/components/assessments/__tests__/AssessmentLinkActions.test.tsx` and `WhatsAppSendButton.test.tsx` verifying dual pathways (automatic send via gateway vs manual `wa.me` pre-filled link), status tone color mapping, WhatsApp dispatch trigger, and URL copy action.
- [X] T017 [P] [US2] Create integration test in `src/modules/assessments/application/__tests__/dispatch-assessment-link.service.test.ts` testing resilient offline handling and deterministic URL fallback when MariaDB pool is unavailable.

### Implementation for User Story 2

- [X] T018 [P] [US2] Create `AppointmentAssessmentsTrigger.tsx` in `src/components/assessments/AppointmentAssessmentsTrigger.tsx` rendering a compact `"نماذج التقييم"` button with a color-coded status badge displaying `completed/total` progress (emerald for all completed, blue/sky for partial, amber for pending, slate for unassigned `0/0`) opening the assessments modal.
- [X] T019 [P] [US2] Create `WhatsAppSendButton.tsx` in `src/components/communications/WhatsAppSendButton.tsx` providing dual-pathway automatic vs direct WhatsApp web sending across multiple shapes (`default`, `pill`, `compact`, `icon` with hover tooltip) and sizes.
- [X] T020 [US2] Implement resilient error handling in `src/actions/care.ts` (`dispatchAssessmentLinkAction`): catch MariaDB pool disconnects, generate deterministic URL in memory without throwing 500s, and return `{ success: false, recoverable: true, assessmentUrl }`.
- [X] T021 [US2] Update `AppointmentsDirectory.tsx` in `src/components/admin/AppointmentsDirectory.tsx`: eliminate wide status clusters, integrate deterministic `assessmentUrl`, and wire `AssessmentLinkActions` with dual-pathway sending.
- [X] T022 [US2] Update `src/app/admin/patients/[id]/page.tsx` and `src/components/admin/patients/PatientAppointmentsList.tsx`: pass `patientId` down and wire assessment link actions.
- [X] T023 [US2] Update existing tests in `src/components/admin/__tests__/AppointmentsDirectory-status-and-actions.test.tsx` to assert the presence of confirmation dropdown actions and resilient assessment actions.

**Checkpoint**: User Stories 1 and 2 are functional across the directory and patient profile.

---

## Phase 5: User Story 3 - Dedicated Forms Catalog & Assignment Rules Settings (Priority: P1)

**Goal**: Provide a dedicated Admin Settings nested route (`/admin/settings/assessments/forms` and `/rules`) under a shared Server Layout, linked directly from Online Care and Clinic Care assessments headers, for managing form definitions and dynamic assignment rules.

**Independent Test**: Navigate to `/admin/settings/assessments` from the header button on `/admin/online-care/assessments` or via Admin Settings navigation; create a new form definition, create/update an assignment rule, toggle active status, and verify changes persist in MariaDB.

### Tests for User Story 3

- [X] T024 [P] [US3] Create unit test in `src/modules/assessments/application/__tests__/assessment-settings.service.test.ts` testing CRUD operations, Zod validation (rejecting malformed URLs or invalid IDs), priority ordering, and inactive form guardrails.

### Implementation for User Story 3

- [X] T025 [P] [US3] Implement `AssessmentSettingsService` in `src/modules/assessments/application/assessment-settings.service.ts` managing form catalog CRUD, assignment rules CRUD, validation invariants, and the idempotent default seeding trigger.
- [X] T026 [P] [US3] Implement Server Actions in `src/actions/assessment-settings.ts` (`upsertAssessmentFormAction`, `toggleAssessmentFormActiveAction`, `upsertAssignmentRuleAction`, `toggleAssignmentRuleActiveAction`, `deleteAssignmentRuleAction`, `seedAssessmentDefaultsAction`) enforcing `requirePermission('admin:settings:general')`.
- [X] T027 [US3] Create Server Layout in `src/app/admin/settings/assessments/layout.tsx` enforcing permissions, rendering the section header with sub-navigation links between `/forms` and `/rules`, and an action button to re-seed default catalog data; create redirect page in `src/app/admin/settings/assessments/page.tsx` forwarding to `/forms`.
- [X] T028 [US3] Implement Forms Catalog View and Dialog in `src/app/admin/settings/assessments/forms/page.tsx`, `views/FormsCatalogView.tsx`, and `views/FormDefinitionDialog.tsx` supporting form listing, creation, editing, platform selection, active toggling, and URL parameter mapping.
- [X] T029 [US3] Implement Assignment Rules View and Dialog in `src/app/admin/settings/assessments/rules/page.tsx`, `views/AssignmentRulesView.tsx`, and `views/AssignmentRuleDialog.tsx` supporting rule creation, editing, priority ordering, match scope (`all_appointments`, `service_type`, `service_id`, `appointment_modality`, `appointment_type`), assignment mode, and delivery channel selection.
- [X] T030 [P] [US3] Add a prominent `"إعدادات نماذج التقييم"` link button in the header of `src/components/admin/care/AssessmentsQueueView.tsx` (linking to `/admin/settings/assessments/forms`) and register `/admin/settings/assessments` under the `'facility'` domain group in `src/components/admin/settings/SettingsNavTabs.tsx`.

**Checkpoint**: Dedicated Assessment Settings nested route is live, accessible, and functional with zero query tabs.

---

## Phase 6: User Story 4 - Native Internal Forms Engine & ERPNext Template Integration (Priority: P2)

**Goal**: Enable native internal forms rendered directly within the Nutrishift Portal using modern shadcn/Tailwind UI components, integrated with ERPNext's `Patient Assessment Template` DocType framework so forms can be filled natively and synced to ERPNext without reinventing the wheel.

**Independent Test**: In `/admin/settings/assessments/forms`, create an internal form by clicking "Fetch Schema from ERPNext"; open the generated internal form URL (`/portal/assessments/[formId]?code=...&appointment=...`), fill in the fields, submit, and verify that the submission persists in `patient_assessments` and projects a `Patient Assessment` record with readings to ERPNext.

### Tests for User Story 4

- [X] T031 [P] [US4] Create unit test in `src/lib/assessments/__tests__/schema-compiler.test.ts` verifying that `compileDynamicFormZodSchema` properly compiles text, number, date, select, and scale rating field constraints into runtime Zod validators.
- [X] T032 [P] [US4] Create integration test in `src/modules/assessments/infrastructure/__tests__/erpnext-template.gateway.test.ts` testing template listing and parameter conversion from ERPNext `Patient Assessment Template`.

### Implementation for User Story 4

- [X] T033 [P] [US4] Implement `ErpNextAssessmentTemplateGateway` in `src/modules/assessments/infrastructure/erpnext-template.gateway.ts` implementing `IErpNextAssessmentTemplateGateway`: query `/api/resource/Patient Assessment Template` and convert `patient_assessment_sheet` child rows into `InternalFormSchemaDefinition`.
- [X] T034 [P] [US4] Implement runtime Zod schema compiler in `src/lib/assessments/schema-compiler.ts` compiling an `InternalFormSchemaDefinition` into a `z.ZodObject` shape with required field checks and range validations.
- [X] T035 [US4] Implement modern schema-driven form components in `src/components/forms/dynamic/`:
  - `DynamicFormRenderer.tsx`: uses `useForm` + `zodResolver`, managing section steps, RTL Arabic layouts, and submission state
  - `FormFieldRenderer.tsx`: renders individual inputs (`Input`, `DateInput`, `Switch`, Radix `Select`, scale 1–10 rating, textarea) using Nutrishift design tokens
  - `FormSectionStepper.tsx`: displays progress indicators across form sections
- [X] T036 [US4] Implement patient-facing filling route in `src/app/portal/assessments/[formId]/page.tsx` loading form schema by `formId`, validating patient/appointment context, and rendering `DynamicFormRenderer`.
- [X] T037 [US4] Implement `submitInternalAssessmentAction` in `src/modules/assessments/application/submit-internal-assessment.action.ts` validating answers against compiled Zod schema, storing raw answers in MariaDB `patient_assessments`, linking `(appointmentId, formId)` in `appointment_assessment_dispatches`, and invoking `erpnextAssessmentSyncProjector`.
- [X] T038 [US4] Update `ERPNextAssessmentSyncProjector` in `src/modules/assessments/infrastructure/sync/erpnext-assessment-sync.projector.ts` to map internal form answers into individual `readings` child rows on ERPNext `Patient Assessment` records matching `patient_assessment_sheet` parameters.
- [X] T039 [US4] Enhance `FormDefinitionDialog.tsx` in `src/app/admin/settings/assessments/forms/views/FormDefinitionDialog.tsx` with an "Import from ERPNext" button calling `ErpNextAssessmentTemplateGateway` to populate fields automatically when configuring an Internal Form.

**Checkpoint**: Internal forms render natively with modern components and sync to ERPNext assessment records seamlessly.

---

## Phase 7: User Story 5 - Seeded Defaults, Booking Auto-Assignment & Webhook Ingestion (Priority: P2)

**Goal**: Dynamically evaluate assignment rules during appointment booking, dispatch auto-send forms with scoped idempotency locks, support scoped multi-form webhook ingestion, and seed default forms/rules idempotently.

**Independent Test**: Run `pnpm seed:comms` twice to confirm idempotent seeding; book an appointment matching multiple rules and verify all forms are attached with appropriate auto-send triggers; submit a webhook payload for one form and confirm only that form transitions to Completed in the directory modal.

### Tests for User Story 5

- [X] T040 [P] [US5] Create unit test in `src/modules/assessments/application/__tests__/rule-resolver.service.test.ts` verifying priority resolution, deduplication across matching rules, empty match handling, and inactive form skipping.
- [X] T041 [P] [US5] Update booking dispatch tests in `src/modules/appointments/application/__tests__/book-appointment-dispatch.test.ts` to test multi-form assignment resolution and scoped dispatching.

### Implementation for User Story 5

- [X] T042 [P] [US5] Implement `AssessmentRuleResolverService` in `src/modules/assessments/application/rule-resolver.service.ts` resolving all matching active rules for an appointment's service types, service IDs, modality, and appointment type sorted by `priority ASC`.
- [X] T043 [US5] Create idempotent seeder `seedAssessmentCatalog` in `src/server/db/seed-assessment-catalog.ts` using `INSERT IGNORE` to seed starter forms and assignment rules from `seed-catalog.ts`, and wire into `src/server/db/seed-platform-defaults.ts`.
- [X] T044 [US5] Update `bookAppointment()` in `src/modules/appointments/application/book-appointment.action.ts` (lines 358–406) to invoke `AssessmentRuleResolverService`: attach all resolved forms via `assessmentDispatchRepository.upsertForAppointmentForm` and trigger omnichannel dispatch only for forms with `assignmentMode === 'auto_on_booking'`.
- [X] T045 [US5] Update `onAppointmentScheduledListener()` in `src/modules/appointments/application/listeners/appointment-scheduled.listener.ts` to accept explicit `formId` and target channels, scoping Redis idempotency lock keys by `assess:${appointmentId}:${formId}:${channel}:...`.
- [X] T046 [US5] Update `ingestAssessmentAction()` in `src/modules/assessments/application/ingest-assessment.action.ts` and route handler in `src/app/api/webhooks/assessments/route.ts`: resolve form configuration dynamically from MariaDB catalog, parse via `FormSchemaAdapterRegistry`, and link submissions strictly by `(appointmentId, formId)` via `assessmentDispatchRepository.linkSubmission`.

**Checkpoint**: Booking auto-assignment, multi-form webhook ingestion, and idempotent seeding are fully integrated.

---

## Phase 8: Polish & Cross-Cutting Verification

**Purpose**: End-to-end verification across all user stories, regression checking, and verification gate execution.

- [X] T047 Execute manual test scenarios per [quickstart.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/061-assessment-forms-settings-and-directory-ux/quickstart.md): verify database seeding, settings UI navigation, directory compact confirmation, multi-form modal actions, internal form filling, booking auto-assignment, and webhook completion.
- [X] T048 [P] Run contract and regression test suite: `pnpm test test/modules/appointments/directory-confirmation-actions.test.ts` and `pnpm test src/components/admin/__tests__/AppointmentsDirectory-status-and-actions.test.tsx`.
- [X] T049 Execute the mandatory project verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build` ensuring zero errors, warnings, or regressions.

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    P1[Phase 1: Setup DDL, Seed Data & Copy] --> P2[Phase 2: Foundational Repositories & Summary Query]
    P2 --> P3[Phase 3: User Story 1 - Compact Confirmation Icon MVP]
    P2 --> P4[Phase 4: User Story 2 - Assessment Trigger & Modal]
    P2 --> P5[Phase 5: User Story 3 - Forms & Rules Settings Routes]
    P5 --> P6[Phase 6: User Story 4 - Native Internal Forms Engine]
    P5 --> P7[Phase 7: User Story 5 - Booking Rules & Seeding]
    P3 --> P8[Phase 8: Polish & Full Verification Gate]
    P4 --> P8
    P6 --> P8
    P7 --> P8
```

### User Story Dependencies

- **User Story 1 (P1)**: Depends on Phase 1 & Phase 2. Can be delivered as an immediate standalone visual MVP.
- **User Story 2 (P1)**: Depends on Phase 2 (Summary query & multi-form dispatch repository). Can be implemented alongside US1.
- **User Story 3 (P1)**: Depends on Phase 2 (Catalog and Rules repositories). Provides the administrative UI for managing forms.
- **User Story 4 (P2)**: Depends on Phase 5 (Forms Catalog UI) to configure and bind internal forms to ERPNext templates.
- **User Story 5 (P2)**: Depends on Phase 5 (Rules definitions) and Phase 2 (Multi-form dispatch repository).

---

## Parallel Opportunities

- **Phase 1**: Tasks `T001`, `T002`, `T003`, `T004`, `T005` can all be executed in parallel.
- **Phase 2**: `T007`, `T008`, `T010` can be built in parallel once `T006` is complete.
- **Phase 3 (US1)**: `T013` (tests) can be created in parallel with `T014`.
- **Phase 4 (US2)**: `T016` (tests), `T018` (trigger button), and `T019` (modal dialog) can be created in parallel.
- **Phase 5 (US3)**: `T024` (tests), `T025` (service), and `T030` (nav links) can be implemented in parallel.
- **Phase 6 (US4)**: `T031` (schema compiler test), `T033` (ERPNext gateway), and `T034` (compiler utility) can run in parallel.
- **Phase 7 (US5)**: `T040` (tests) and `T042` (resolver service) can be written in parallel.

---

## Implementation Strategy

### MVP First (User Story 1)
1. Complete Phase 1 (DDL & Copy) and Phase 2 (Foundational types & repositories).
2. Complete Phase 3 (User Story 1: Compact Confirmation Icon + Popover).
3. **Validate**: The Appointments Directory table immediately frees up screen space and confirmation actions work cleanly.

### Incremental Delivery
1. Add **User Story 2**: Replace `"جاهز للإرسال"` and inline buttons with `"نماذج التقييم"` modal trigger in both directory and patient profile.
2. Add **User Story 3**: Deploy `/admin/settings/assessments/forms` and `/rules` for dynamic management.
3. Add **User Story 4**: Enable native internal forms with ERPNext `Patient Assessment Template` import and dynamic shadcn rendering.
4. Add **User Story 5**: Hook booking auto-assignment and multi-form webhook linking.
5. Execute Phase 8 verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`).
