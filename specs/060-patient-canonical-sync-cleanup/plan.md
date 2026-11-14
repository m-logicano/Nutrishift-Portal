# Implementation Plan: Patient Custom Fields Provisioning, Fail-Loud Identity Sync & Canonical Beta Cleanup

**Branch**: `060-patient-canonical-sync-cleanup` | **Date**: 2026-11-12 | **Spec**: [`specs/060-patient-canonical-sync-cleanup/spec.md`](./spec.md)  
**Input**: Feature specification from `/specs/060-patient-canonical-sync-cleanup/spec.md`

---

## Summary

Resolve the root causes behind duplicate ERPNext patient records (`mdi bridge` / `mdi bridge - 1`, `Mahmoud Mostafa - 1/-2/-3`), HTTP 417 (`DataError: Field not permitted in query`) list-query failures, and non-canonical legacy `Patient` IDs across three coordinated workstreams:
1. **Path A — ERPNext `Patient` Custom Fields Provisioning**: Add idempotent non-destructive setup script [`scripts/erpnext-finance/07-setup-patient-custom-fields.js`](../../scripts/erpnext-finance/07-setup-patient-custom-fields.js) (wired into [`scripts/erpnext-finance/setup-all.js`](../../scripts/erpnext-finance/setup-all.js)) to create `custom_subscription_tier`, `custom_family_role`, `custom_primary_patient`, and `custom_trial_redeemed_at` on `Patient`, and verify all list/filter queries return HTTP 200.
2. **Portal Query, Fail-Loud & Sync Integrity Fixes**: Remove the dead `primary_healthcare_practitioner` field from `resolvePatientByIdentifier()` (`src/lib/erpnext/services.ts`), add `{ skipCache: true }` in `syncMemberWithERPNext()`, request `custom_subscription_tier` in login/sync/directory projections (`services.ts`, `patient-directory.ts`), replace silent `catch` fallbacks with fail-loud error propagation (`services.ts`, `erpnext-patient.gateway.ts`, `patient-directory.ts`), and fix `consumeTrial()` (`src/modules/subscriptions/trial.ts`) to send MariaDB-valid `formatClinicDateTime(new Date())`.
3. **Beta Data Cleanup & Clean Canonical Patient Recreation**: Add dry-run/execute script `scripts/erpnext/cleanup-legacy-beta-patients.js` to purge unused Oct 24 orphan duplicates (`mdi bridge`, `Mahmoud Mostafa - 2/-3`), delete pre-Nov-6 test junk and legacy Patients + related clinical/financial docs in strict FK/ledger order (preserving `User/*`, `Healthcare Practitioner/*`, and canonical `PAT-2026-00001` / `PAT-2026-00002`), and cleanly recreate active test user Customer+Patient pairs so every Patient carries canonical `PAT-2026-XXXXX` (`PAT-2026-00003+`) and clean `Customer` names without `- 1`.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16.4.3 (App Router), React 19.3.0, Node.js (bootstrap/cleanup scripts)  
**Primary Dependencies**: `zod`, `erpnext` REST gateway (`src/lib/erpnext/client.ts`), `formatClinicDateTime` (`src/lib/timezone.ts`), Redis (`ioredis`)  
**Storage**: ERPNext Healthcare v15 (`Patient`, `Customer`, `Contact`, `User`, `Healthcare Practitioner`, `Patient Appointment`, `Sales Invoice`, `Payment Entry`, `Vital Signs`, `Address`, `File`, `Custom Field`, `Accounts Settings`), Redis (`127.0.0.1:6379`)  
**Testing**: Vitest (`pnpm test`), TypeScript (`pnpm type-check`), ESLint (`pnpm lint`), Next.js build (`pnpm build`), plus live ERPNext `--verify` / `--dry-run` checks  
**Target Platform**: Node.js server runtime + ERPNext v15 REST API  
**Project Type**: Full-stack multi-tenant clinical nutrition portal + ERPNext provisioning CLI scripts  
**Performance Goals**: Identity lookup adds zero extra round-trips; dry-run audit finishes < 5s against live beta dataset  
**Constraints**:
- Constitution Principles I–VII (`Fail Loud`, `No Hardcoded Values`, `Plan Before Act`, `Non-Destructive External Integration`, `SOLID`, `Strict Type Safety`, `TDD & Verification Gate`)
- Strictly read-only reference repo `c:\wamp64\www\mdiprove-local` (never modified)
- Preserve `Healthcare Practitioner/Mahmoud Mostafa` + shared `User/0101286655@portal.nutri-shift.com` and existing post-Nov-6 canonical records (`PAT-2026-00001`, `PAT-2026-00002`)
- Always restore `Accounts Settings.delete_linked_ledger_entries = 0` in `finally` during cleanup execution

---

## Constitution Check

*GATE: Verified against `.specify/memory/constitution.md` (v1.0.1).*

### Pre-Design & Post-Design Gate Evaluation

| Principle | Pre-Design | Post-Design | Justification / Enforcement |
|---|---|---|---|
| **I. Fail Loud (Never Silent Fallbacks)** | PASS | PASS | Removes silent `catch { return { customer: null, patient: null }; }` in `resolvePatientByIdentifier()`, silent `catch` -> `[]` / `null` on non-404 errors in `ERPNextPatientGateway` (`findPatientByCode`, `findPatientsByCustomer`, `findPatientsByPhone`), and silent `catch` -> `[]` in `patient-directory.ts` (`listPatients`, `searchPatients`, `searchFamilyAccounts`). |
| **II. No Hardcoded Values** | PASS | PASS | Custom field definitions follow typed constant specs (mirrored cleanly in `contracts/patient-custom-fields.contract.ts`); Tier names match existing portal `PlanTier` / `subscription-override.ts` / `erpnext-login.ts` config; no inline fallback URLs beyond env loading. |
| **III. Plan Before Act** | PASS | PASS | Full `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, and `plan.md` completed under `specs/060-patient-canonical-sync-cleanup/` prior to code changes or live ERPNext mutations. |
| **IV. Non-Destructive External Integration** | PASS | PASS | Creates standard `Custom Field` records (`custom_*`) on `Patient` exclusively; zero core DocType schema JSON edits and zero core select option property setters. Uses native ERPNext `PAT-.YYYY.-` naming series by clean Patient recreation rather than manual counter tampering. |
| **V. SOLID & View-Component Separation** | PASS | PASS | Separation between provisioning scripts (`scripts/erpnext-finance/`, `scripts/erpnext/`), domain/gateway adapters (`src/lib/erpnext/`, `src/modules/patients/`, `src/modules/admin/`), and UI consumers (no React component edits needed). |
| **VI. Strict Type Safety & Boundary Validation** | PASS | PASS | Zero `any` introduced; existing Zod `PatientDocSchema` / `CustomerDocSchema` validation remains enforced at every ERPNext API boundary. |
| **VII. Test-Driven Verification & Quality Gate** | PASS | PASS | Unit tests added for `resolvePatientByIdentifier`, `syncMemberWithERPNext`, `ERPNextPatientGateway`, `patient-directory`, and `consumeTrial`; gated on `pnpm lint && pnpm type-check && pnpm test && pnpm build` + live HTTP 200 & canonical ID verification. |

---

## Project Structure

### Documentation (this feature)

```text
specs/060-patient-canonical-sync-cleanup/
├── spec.md                                        # User stories, requirements (FR-001..FR-010), success criteria
├── plan.md                                        # This file (/speckit-plan output)
├── research.md                                    # Phase 0 live ERPNext audit, field matrix, delete-vs-rename proof
├── data-model.md                                  # Phase 1 Custom Field definitions, query contracts, cleanup teardown order
├── quickstart.md                                  # Phase 1 step-by-step execution & verification runbook
└── contracts/
    ├── patient-custom-fields.contract.ts          # Authoritative Custom Field metadata + verification contract
    └── beta-patient-cleanup.contract.ts           # Cohort classification & dry-run/execute telemetry contract
```

### Source Code & Scripts Affected (`c:\wamp64\www\Nutrishift-Portal\`)

```text
scripts/
├── erpnext-finance/
│   ├── 07-setup-patient-custom-fields.js          # [NEW] Idempotent Path A Custom Field installer (--execute / --verify)
│   └── setup-all.js                               # [MODIFY] Wire step for 07-setup-patient-custom-fields.js
└── erpnext/
    └── cleanup-legacy-beta-patients.js            # [NEW] Dry-run / execute cleanup of orphans, beta junk & legacy recreate

src/
├── lib/
│   └── erpnext/
│       ├── services.ts                            # [MODIFY] Remove primary_healthcare_practitioner, add tier/family fields, order_by, remove silent catch, pass { skipCache: true } in syncMemberWithERPNext
│       └── __tests__/
│           └── resolve-patient-sync.test.ts       # [NEW] Vitest tests for 417 fail-loud, primary selection, & skipCache
├── modules/
│   ├── admin/
│   │   ├── patient-directory.ts                   # [MODIFY] Include custom_subscription_tier in listPatients fields; re-throw API errors loudly
│   │   └── __tests__/
│   │       └── patient-directory.test.ts          # [NEW] Vitest tests for directory fields, tier filter & fail-loud error propagation
│   ├── patients/
│   │   ├── infrastructure/
│   │   │   └── erpnext-patient.gateway.ts         # [MODIFY] Return null only on 404 in findPatientByCode; re-throw errors in findPatientsByCustomer/Phone
│   │   └── application/
│   │       └── __tests__/
│   │           └── erpnext-patient.gateway.test.ts # [NEW] Vitest tests for gateway 404 vs 417/500 fail-loud behavior
│   └── subscriptions/
│       ├── trial.ts                               # [MODIFY] Format custom_trial_redeemed_at via formatClinicDateTime(new Date())
│       └── __tests__/
│           └── trial.test.ts                      # [NEW] Vitest test verifying YYYY-MM-DD HH:mm:ss MariaDB format
```

**Structure Decision**: Reuse the repository's existing `scripts/erpnext-finance/0X-*.js` convention (with `dry-run` default + `--execute`/`--verify` flags) and existing `src/lib/erpnext/`, `src/modules/patients/`, `src/modules/admin/`, and `src/modules/subscriptions/` layers without adding speculative abstractions or modifying read-only `mdiprove-local`.

---

## Phased Execution Plan

### Phase A — ERPNext Schema Foundation (Path A Custom Fields)
- **What**: Create `scripts/erpnext-finance/07-setup-patient-custom-fields.js` and add it to `scripts/erpnext-finance/setup-all.js`; run against live ERPNext (`--execute` then `--verify`) to provision `custom_subscription_tier`, `custom_family_role`, `custom_primary_patient`, and `custom_trial_redeemed_at` on `Patient`.
- **Why**: Eliminates live HTTP 417 errors across directory tier filtering, family account lookup, patient phone/customer gateway search, and trial redemption persistence.
- **Risks & Mitigations**: Additive Custom Field creation is non-destructive and reversible via Custom Field deletion; check insert order (`insert_after`) cleanly handles existing ERPNext Patient sections (`status`, `customer`).

### Phase B — Portal Code Fixes & Automated Unit Tests (TDD)
- **What**:
  1. Write unit tests first covering failing HTTP 417/500 propagation (`resolvePatientByIdentifier`, `ERPNextPatientGateway`, `patient-directory`), cache-bypass sync (`syncMemberWithERPNext`), deterministic primary-holder selection, and MariaDB datetime formatting (`consumeTrial`).
  2. Fix `src/lib/erpnext/services.ts` (`resolvePatientByIdentifier` + `syncMemberWithERPNext`), `src/modules/admin/patient-directory.ts`, `src/modules/patients/infrastructure/erpnext-patient.gateway.ts`, and `src/modules/subscriptions/trial.ts`.
  3. Run full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`).
- **Why**: Stops silent data-loss/duplicate creation, surfaces real ERPNext errors immediately (Constitution Principle I), fixes tier visibility in Admin Directory & auth sessions, and satisfies MariaDB datetime formatting rules.
- **Risks & Mitigations**: Re-throwing API errors in `patient-directory.ts` surfaces errors in `/admin/patients` error boundary instead of showing a misleading empty table; confirm existing callers (`resolvePatientIdentity`, `loginWithERPNext`, `AdminPatientsPage`) handle thrown errors safely without silent catches hiding bugs.

### Phase C — ERPNext Beta Data Cleanup & Clean Canonical Patient Recreation
- **What**:
  1. Create `scripts/erpnext/cleanup-legacy-beta-patients.js` implementing cohort classification (`PROTECTED_CANONICAL`, `ORPHAN_DUPLICATE`, `TEST_FIXTURE_PURGE`, `ACTIVE_LEGACY_RECREATE`) and run `--dry-run` first to review exact targets against live ERPNext.
  2. Run `--execute`: safely toggle `Accounts Settings.delete_linked_ledger_entries` (wrapped in `try/finally` restoring `0`), cancel/delete linked beta `Payment Entry` -> `Sales Invoice` -> `Patient Appointment` -> `Vital Signs` -> `Address` -> `Patient` -> `Contact` -> `Customer`, while preserving `PAT-2026-00001`, `PAT-2026-00002`, active `User/*`, and `Healthcare Practitioner/*`.
  3. Recreate active beta user `Customer` (no `- 1` suffix) + `Patient` (`PAT-2026-00003+`) profiles cleanly, then invalidate relevant Redis/Next cache keys and verify Portal UI (`/admin/patients`, `/admin/appointments`, `/admin/queue`).
- **Why**: Cleans Oct 24 duplicate orphans and cluttered pre-Nov-6 test transactions, eliminates `- 1` Customer/Patient suffixes, and ensures ERPNext's `PAT-.YYYY.-` naming series increments natively without manual `tabSeries` counter mismatch.
- **Risks & Mitigations**:
  - Financial docs with `docstatus = 1` cannot be deleted without cancelling Payments before Invoices -> strict teardown order prevents partial cleanup.
  - `User/0101286655@portal.nutri-shift.com` is shared with `Healthcare Practitioner/Mahmoud Mostafa` -> explicitly excluded from deletion (preserving all `User` docs also retains email/password test credentials like `Mariam Hassan`).
  - Temporary relaxation of `delete_linked_ledger_entries` could remain `1` if script crashes -> guarded by unconditional `finally` reset + post-run assertion.

---

## Complexity Tracking

> No Constitution violations exist. All work adheres cleanly to existing layers and non-destructive ERPNext Custom Field extension rules.
