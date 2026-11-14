# Tasks: Patient Custom Fields Provisioning, Fail-Loud Identity Sync & Canonical Beta Cleanup

**Feature**: `060-patient-canonical-sync-cleanup`  
**Input**: [`spec.md`](./spec.md), [`plan.md`](./plan.md), [`data-model.md`](./data-model.md), [`contracts/`](./contracts/)  
**Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: `US1` (Path A Custom Fields), `US2` (Fail-Loud Portal Sync), `US3` (Beta Cleanup & Canonical Recreate)

---

## Phase 1: Path A — ERPNext `Patient` Custom Fields Provisioning (US1)

- [X] T001 [US1] Create idempotent Path A installer script in `scripts/erpnext-finance/07-setup-patient-custom-fields.js` supporting dry-run default, `--execute`, and `--verify` for `custom_subscription_tier`, `custom_family_role`, `custom_primary_patient`, and `custom_trial_redeemed_at` per `contracts/patient-custom-fields.contract.ts`.
- [X] T002 [US1] Register `07-setup-patient-custom-fields.js` step in `scripts/erpnext-finance/setup-all.js`.
- [X] T003 [US1] Run `node scripts/erpnext-finance/07-setup-patient-custom-fields.js`, `--execute`, and `--verify` against live ERPNext and confirm HTTP 200 on list and filter queries.

---

## Phase 2: TDD Tests First — Portal Fail-Loud, Sync & Trial Integrity (US2)

- [X] T004 [P] [US2] Write failing Vitest tests in `src/lib/erpnext/__tests__/resolve-patient-sync.test.ts` verifying removal of `primary_healthcare_practitioner`, inclusion of `custom_subscription_tier`/`custom_family_role`/`custom_primary_patient` with `order_by=creation asc`, deterministic primary-holder selection, fail-loud rethrow on HTTP 417/500, and `{ skipCache: true }` usage in `syncMemberWithERPNext`.
- [X] T005 [P] [US2] Write failing Vitest tests in `src/modules/patients/application/__tests__/erpnext-patient.gateway.test.ts` verifying `findPatientByCode` returns `null` only on `ERPNextApiError` `status === 404` and rethrows unexpected errors, and `findPatientsByCustomer` / `findPatientsByPhone` rethrow errors instead of silently returning `[]`.
- [X] T006 [P] [US2] Write failing Vitest tests in `src/modules/admin/__tests__/patient-directory.test.ts` verifying `listPatients` requests `custom_subscription_tier` in `fields` and `listPatients`, `searchPatients`, and `searchFamilyAccounts` throw loudly on unexpected ERPNext API errors instead of returning empty arrays.
- [X] T007 [P] [US2] Write failing Vitest tests in `src/modules/subscriptions/__tests__/trial.test.ts` verifying `consumeTrial` writes MariaDB clinic datetime (`YYYY-MM-DD HH:mm:ss` without `'T'`/`'Z'`) and `isTrialEligible` only returns `false` cleanly for genuine eligibility/404 vs unexpected errors.

---

## Phase 3: Portal Code Implementation & Targeted Verification (US2)

- [X] T008 [US2] Update `resolvePatientByIdentifier` and `syncMemberWithERPNext` in `src/lib/erpnext/services.ts` with clean <=20-line helpers (remove `primary_healthcare_practitioner`, add custom fields + `order_by=creation asc`, deterministically pick primary patient, propagate API errors loudly, pass `{ skipCache: true }` in `syncMemberWithERPNext`).
- [X] T009 [P] [US2] Update `src/modules/patients/infrastructure/erpnext-patient.gateway.ts` so `findPatientByCode` returns `null` only on 404 and all gateway queries fail loudly on unexpected API/schema errors.
- [X] T010 [P] [US2] Update `src/modules/admin/patient-directory.ts` to include `'custom_subscription_tier'` in `listPatients` fields and propagate errors loudly in `listPatients`, `searchPatients`, and `searchFamilyAccounts` (keeping clean behavior when `get_count` cannot support `or_filters` only if applicable, without swallowing API failures).
- [X] T011 [P] [US2] Update `src/modules/subscriptions/trial.ts` to format `custom_trial_redeemed_at` with `formatClinicDateTime(new Date())` and distinguish expected `404` from unexpected API errors in `isTrialEligible`.
- [X] T012 [US2] Run targeted Vitest tests (`resolve-patient-sync.test.ts`, `erpnext-patient.gateway.test.ts`, `patient-directory.test.ts`, `trial.test.ts`, `test/admin-patient-directory.test.ts`, `services.auth.test.ts`) and verify 100% pass.

---

## Phase 4: Beta ERPNext Cleanup, Clean Canonical Recreation & Final Gate (US3)

- [X] T013 [US3] Create `scripts/erpnext/cleanup-legacy-beta-patients.js` implementing cohort classification (`PROTECTED_CANONICAL`, `ORPHAN_DUPLICATE`, `TEST_FIXTURE_PURGE`, `ACTIVE_LEGACY_RECREATE`), dynamic link discovery, strict teardown order with `Accounts Settings.delete_linked_ledger_entries` guarded in `try/finally`, protection of `PAT-2026-00001`/`00002`, active `User/*`, and `Healthcare Practitioner/*`, clean recreation of active beta accounts, and Redis inspection/cache cleanup.
- [X] T014 [US3] Run `node scripts/erpnext/cleanup-legacy-beta-patients.js` (dry run), verify plan, run `--execute`, then re-run dry run & live ERPNext verification queries confirming all Patients match `^PAT-2026-\d{5}$`, zero `- 1` duplicates remain, `Healthcare Practitioner/Mahmoud Mostafa` is intact, and `Accounts Settings.delete_linked_ledger_entries === 0`.
- [X] T015 [US3] Verify Redis / Next.js cache cleanliness and live ERPNext Patient list/filter `HTTP 200` queries post-cleanup.
- [X] T016 [US1, US2, US3] Run full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and confirm zero errors across lint, TypeScript, tests, and production build.
