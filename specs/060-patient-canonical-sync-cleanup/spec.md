# Feature Specification: Patient Custom Fields Provisioning, Fail-Loud Identity Sync & Canonical Beta Data Cleanup

**Feature Branch**: `060-patient-canonical-sync-cleanup`
**Created**: 2026-11-12
**Status**: Draft
**Input**: User request:
1. "Recommendation: Path A. Create the three Custom Fields in ERPNext, then verify all queries return 200. The portal code is correct in intent — it was written for an ERPNext that has these fields. The ERPNext instance is what's behind."
2. "Fix 2 — ERPNext Data Cleanup: Delete the unused Oct 24 orphan records and any related data to them (system still beta and no production important data)."
3. "Rename legacy Patients to canonical PAT-2026-XXXXX series — why not delete them with all related data and recreate cleanly (system still beta and no production important data)."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Provision Missing ERPNext Patient Custom Fields (Path A) (Priority: P1)

An administrator or bootstrap runner ensures the live ERPNext instance has all required non-destructive `Custom Field` definitions on the `Patient` DocType (`custom_subscription_tier`, `custom_family_role`, `custom_primary_patient`, and `custom_trial_redeemed_at`) so that every Portal list query (`fields=[...]`, `filters=[...]`) returns HTTP 200 instead of HTTP 417 (`DataError: Field not permitted in query`).

**Why this priority**: HTTP 417 on missing `Patient` fields is the root trigger of both broken directory/family features and the `resolvePatientByIdentifier` failure that spawned duplicate `Customer`/`Patient` records (`mdi bridge - 1`, `Mahmoud Mostafa - 1/-2/-3`).

**Independent Test**: Run the ERPNext Patient custom-field setup script in `--execute` then `--verify` mode, and execute live `GET /api/resource/Patient` list queries requesting `custom_subscription_tier`, `custom_family_role`, and `custom_primary_patient` and filtering by `custom_subscription_tier = "free"`, confirming HTTP 200 on every query.

**Acceptance Scenarios**:

1. **Given** live ERPNext currently has only `Patient-stripe_customer_id`, **When** the Patient custom-field provisioning script runs in dry-run mode, **Then** it previews the exact missing `Custom Field` records without mutating ERPNext.
2. **Given** dry-run preview is approved and `--execute` runs, **When** provisioning completes, **Then** `Patient` contains `custom_subscription_tier` (`Select`, default `'free'`), `custom_family_role` (`Select`, default `'Primary Account Holder'`), `custom_primary_patient` (`Link` to `Patient`), and `custom_trial_redeemed_at` (`Datetime`) as non-destructive `Custom Field`s without mutating any core DocType JSON or Property Setters.
3. **Given** the custom fields exist in ERPNext, **When** `listPatients({ tier: 'free' })`, `searchFamilyAccounts('mdi')`, `findPatientsByCustomer(...)`, and `findPatientsByPhone(...)` execute, **Then** ERPNext returns HTTP 200 without `Field not permitted in query`.

---

### User Story 2 - Fail-Loud & Idempotent Patient/Customer Resolution in Portal Code (Priority: P1)

When a patient authenticates via Google OAuth, credentials login, walk-in registration, or appointment booking, the Portal must query only valid ERPNext `Patient` fields, surface ERPNext API failures loudly instead of returning `{ customer: null, patient: null }`, bypass stale fetch cache during write-sync flows, and deterministically resolve the primary `Patient` linked to a `Customer`.

**Why this priority**: Even with custom fields provisioned, `primary_healthcare_practitioner` in `src/lib/erpnext/services.ts` still triggers HTTP 417, and silent `catch` blocks hide ERPNext errors and convert lookup failures into duplicate record creation.

**Independent Test**: Unit test `resolvePatientByIdentifier`, `syncMemberWithERPNext`, `ERPNextPatientGateway`, and `patient-directory` with mocked HTTP 417 / 500 responses and verify no dead fields are queried, errors propagate instead of triggering duplicate `POST /api/resource/Customer`, and `{ skipCache: true }` is used during `syncMemberWithERPNext`.

**Acceptance Scenarios**:

1. **Given** a `Customer` exists for an email or phone in ERPNext, **When** `resolvePatientByIdentifier` queries `Patient` by `customer`, **Then** it MUST NOT include `primary_healthcare_practitioner` in `fields`, and MUST include `custom_subscription_tier`, `custom_family_role`, and `custom_primary_patient`.
2. **Given** ERPNext returns an unexpected API error (e.g., 417, 500, or network error) during `Customer` or `Patient` lookup, **When** `resolvePatientByIdentifier`, `ERPNextPatientGateway.findPatientsByCustomer`/`findPatientsByPhone`, or `patient-directory` functions run, **Then** they MUST fail loudly by logging structured context and re-throwing the error rather than silently returning `{ customer: null, patient: null }` or `[]`.
3. **Given** a returning member logs in via Google or walk-in sync runs immediately after registration, **When** `syncMemberWithERPNext` calls `resolvePatientByIdentifier`, **Then** it passes `{ skipCache: true }` so freshly created `Customer`/`Patient` records are immediately visible and never duplicated.

---

### User Story 3 - Non-Production Beta Cleanup: Orphan Removal & Clean Legacy Patient Recreation (Priority: P2)

An operator cleans up the beta ERPNext dataset safely in a deterministic, repeatable sequence (with `--dry-run` preview first):
1. Permanently deletes unused Oct 24 orphan duplicates (`Patient/mdi bridge`, `Contact/mdi bridge-mdi bridge`, `Customer/mdi bridge`, plus empty `Mahmoud Mostafa - 2` and `- 3` `Customer`/`Contact` duplicates).
2. Deletes pre-Nov-6 legacy-ID patients (whose `name` used free text instead of `PAT-2026-XXXXX`) along with their beta test appointments, invoices, payments, vitals, and `- 1` customers/contacts, and cleanly recreates the active test user accounts (`mdibridge1@gmail.com`, `mahmoud.mostafa20132013@gmail.com`, `mariam.hassan.test@nutri-shift.com`, `0101286655@portal.nutri-shift.com`) through canonical creation so every Patient receives a canonical `PAT-2026-XXXXX` ID (`PAT-2026-00003+`) and clean `Customer` name without `- 1`, while leaving post-Nov-6 canonical records (`PAT-2026-00001`, `PAT-2026-00002`) and shared staff practitioner links (`Healthcare Practitioner/Mahmoud Mostafa` + `User/0101286655@portal.nutri-shift.com`) intact.

**Why this priority**: Clears polluted beta records, eliminates `- 1` suffixes on both `Customer` and `Patient`, advances ERPNext `PAT-.YYYY.-` `tabSeries` naturally without manual counter drift, and lets the team validate clean end-to-end flows with canonical `PAT-2026-XXXXX` IDs everywhere in the Portal UI.

**Independent Test**: Run the cleanup script in `--dry-run` mode and confirm the exact deletion/recreation manifest matches live ERPNext classifications; then execute `--execute` and verify 0 legacy-named Patients remain, `PAT-2026-00001` and `PAT-2026-00002` are preserved untouched, recreated active users hold `PAT-2026-00003+`, `Healthcare Practitioner/Mahmoud Mostafa` still links to `User/0101286655@portal.nutri-shift.com`, and Portal Admin directory/queue UI displays canonical IDs.

**Acceptance Scenarios**:

1. **Given** live ERPNext has `Accounts Settings.delete_linked_ledger_entries = 0`, **When** deleting beta Patients that have submitted/cancelled `Sales Invoice` or `Payment Entry` documents, **Then** the cleanup script cancels any `docstatus = 1` payments before invoices, temporarily enables `delete_linked_ledger_entries` (restoring `0` in a `finally` block), deletes child financial/clinical docs in strict FK order, and clears stale Redis/Next cache keys.
2. **Given** `User/0101286655@portal.nutri-shift.com` is linked to both `Healthcare Practitioner/Mahmoud Mostafa` and legacy `Patient/محمود مصطفى`, **When** `Patient/محمود مصطفى` is deleted and recreated as canonical `PAT-2026-XXXXX`, **Then** `User/0101286655@portal.nutri-shift.com` and `Healthcare Practitioner/Mahmoud Mostafa` MUST NOT be deleted.
3. **Given** post-Nov-6 canonical patients (`PAT-2026-00001` `سملى سيد`, `PAT-2026-00002` `elhedya site`) already follow `PAT-.YYYY.-`, **When** the cleanup executes, **Then** they and their appointments/invoices/addresses MUST remain untouched.

---

### Edge Cases

- What if `Customer/mdi bridge` or another orphan customer has unexpected linked `Sales Invoice`, `Payment Entry`, or `Sales Order` records created after investigation? The dry-run & pre-flight check MUST enumerate all live references dynamically rather than hardcoding static IDs, and abort if an unrecognized non-beta link exists.
- What if a recreated active account (`mdibridge1@gmail.com` or `mahmoud.mostafa20132013@gmail.com`) uses Google OAuth vs `mariam.hassan.test@nutri-shift.com` uses password login? Preserving the existing ERPNext `User` records when purging `Patient`/`Customer`/`Contact` preserves password credentials AND protects `Healthcare Practitioner` links, while `POST /api/resource/Patient` with `email` automatically binds `user_id` to the existing `User`.
- What happens to ERPNext `Accounts Settings.delete_linked_ledger_entries` if deletion fails mid-script? A `try ... finally` block MUST always restore `delete_linked_ledger_entries = 0` so accounting integrity is never left relaxed.
- What happens if `syncMemberWithERPNext` runs concurrently on double OAuth callback? `{ skipCache: true }` plus deterministic primary-holder selection avoids duplicate creation or dependent mixups.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide an idempotent Node script (`scripts/erpnext-finance/07-setup-patient-custom-fields.js`, integrated into `scripts/erpnext-finance/setup-all.js`) with dry-run default, `--execute`, and `--verify` modes to provision missing `Custom Field` records on ERPNext `Patient` (`custom_subscription_tier`, `custom_family_role`, `custom_primary_patient`, `custom_trial_redeemed_at`).
- **FR-002**: `custom_subscription_tier` MUST be provisioned as `Select` with options supporting all tiers read/written by the Portal (`free`, `starter`, `vip`, `intensive`, `elite`, `paid`, `premium`, `pro`, `admin`) and default `'free'`.
- **FR-003**: `resolvePatientByIdentifier` in `src/lib/erpnext/services.ts` MUST remove `primary_healthcare_practitioner` from its `Patient` query `fields` list and MUST request `custom_subscription_tier`, `custom_family_role`, and `custom_primary_patient`.
- **FR-004**: `resolvePatientByIdentifier`, `ERPNextPatientGateway` (`findPatientsByCustomer`, `findPatientsByPhone`), and `src/modules/admin/patient-directory.ts` (`listPatients`, `searchPatients`, `searchFamilyAccounts`) MUST NOT silently swallow unexpected ERPNext API or schema errors; they MUST log contextual diagnostics and propagate errors loudly. (Genuine 404/empty result sets still return `null`/`[]`.)
- **FR-005**: `syncMemberWithERPNext` MUST invoke `resolvePatientByIdentifier(cleanEmail, { skipCache: true })` to prevent stale Next.js fetch cache from triggering duplicate `Customer`/`Patient` creation.
- **FR-006**: `listPatients` in `src/modules/admin/patient-directory.ts` MUST include `custom_subscription_tier` in its `fields` parameter so table tier badges render real ERPNext values rather than falling back to Zod `'free'`.
- **FR-007**: `consumeTrial` in `src/modules/subscriptions/trial.ts` MUST format `custom_trial_redeemed_at` in clinic/MariaDB `YYYY-MM-DD HH:mm:ss` format instead of ISO-8601 `'T'/'Z'` per Constitution database invariants.
- **FR-008**: A dedicated beta cleanup script (`scripts/erpnext/cleanup-legacy-beta-patients.js`) MUST classify live ERPNext Patients into protected canonical records (`PAT-2026-*`), orphan duplicates, test junk, and active legacy users to recreate, with safe `--dry-run` inspection before `--execute`.
- **FR-009**: Executing cleanup MUST delete Oct 24 orphan records (`mdi bridge`, `Mahmoud Mostafa - 2`, `- 3`), purge test fixtures and pre-Nov-6 legacy Patients (cancelling and deleting linked beta `Payment Entry`, `Sales Invoice`, `Patient Appointment`, `Vital Signs`, `Address`, `Contact`, `Customer` in strict dependency order), preserve `Healthcare Practitioner` records and active `User` accounts (`0101286655@portal.nutri-shift.com`, `mdibridge1@gmail.com`, `mahmoud.mostafa20132013@gmail.com`, `mariam.hassan.test@nutri-shift.com`) as well as canonical `PAT-2026-00001` and `PAT-2026-00002`, and cleanly recreate the active patient accounts under `PAT-2026-XXXXX`.
- **FR-010**: After ERPNext data cleanup and recreation, all affected Next.js cache tags and relevant Redis keys MUST be invalidated/verified, and Portal routes (`/admin/patients`, `/admin/appointments`, `/admin/queue`) MUST reflect canonical IDs only.

### Key Entities

- **ERPNext `Custom Field` (on `Patient`)**: Non-destructive vendor metadata extension enabling filtered queries and persisted subscription tier, family hierarchy, and trial redemption state.
- **Patient Identity Trio (`User` + `Customer` + `Patient` + `Contact`)**: Linked ERPNext entities where `Patient.name` follows `PAT-.YYYY.-` (`PAT-2026-XXXXX`), `Customer.name` follows clean `customer_name` without `- 1` collisions, and `User` may also link staff (`Healthcare Practitioner`).
- **Beta Cleanup Cohort**: Deterministic classification of live ERPNext patient records into `PROTECTED_CANONICAL`, `ORPHAN_DUPLICATE`, `TEST_FIXTURE_PURGE`, and `ACTIVE_LEGACY_RECREATE`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All live ERPNext `Patient` queries from `services.ts`, `patient-directory.ts`, `erpnext-patient.gateway.ts`, and `trial.ts` return `HTTP 200 OK` (0 `HTTP 417 Field not permitted in query` errors).
- **SC-002**: Zero legacy free-text `Patient.name` documents or `- 1` / `- 2` / `- 3` duplicate `Customer`/`Patient` pairs remain in live ERPNext after cleanup; all Patients follow `PAT-2026-XXXXX` while `PAT-2026-00001` and `PAT-2026-00002` remain intact.
- **SC-003**: Automated Vitest tests cover HTTP 417/500 fail-loud behavior in `resolvePatientByIdentifier`, `syncMemberWithERPNext` cache bypass & duplicate prevention, `ERPNextPatientGateway` error propagation, and `patient-directory` tier field querying.
- **SC-004**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` passes with zero errors or warnings.

---

## Assumptions

- ERPNext instance (`ERPNEXT_URL`) is accessible via `ERPNEXT_ADMIN_API_KEY` / `ERPNEXT_ADMIN_API_SECRET` in `.env.local` for non-destructive `Custom Field` creation and beta cleanup execution.
- System is currently in beta and contains no production patient or financial data that must be retained on pre-`2026-11-06` legacy Patients, while `PAT-2026-00001`, `PAT-2026-00002`, and seed B2B accounting fixtures (`Grant Plastics Ltd.`, `Palmer Productions Ltd.`, `West View Software Ltd.`) remain untouched.
- `Selling Settings.cust_master_name = "Customer Name"` remains intentional for Customer master naming; eliminating orphan `- 1` duplicates restores clean `Customer` names without suffixes.
