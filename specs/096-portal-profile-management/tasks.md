---

description: "Actionable task list for Portal Self-Service Profile Management (096)"
---

# Tasks: Portal Self-Service Profile Management

**Input**: Design documents from `/specs/096-portal-profile-management/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/profile-management.contract.ts`, `quickstart.md`

**Organization**: Tasks are grouped by phase and user story to enable independent verification and TDD where appropriate.

## Phase 1: Setup (Config & Bilingual Copy)

**Purpose**: Centralize domain constants, validation tuples, and AR/EN localization copy before building domain schemas and UI.

- [X] T001 Create profile configuration constants (`PORTAL_BLOOD_GROUPS`, `PORTAL_MARITAL_STATUSES`, rate-limit windows) in `src/config/portal-profile.ts`
- [X] T002 [P] Create Arabic RTL copy dictionary in `src/copy/portal-profile.ar.ts`
- [X] T003 [P] Create English LTR copy dictionary in `src/copy/portal-profile.en.ts`
- [X] T004 Create locale selector and re-exports in `src/copy/portal-profile.ts`

---

## Phase 2: Foundational (Domain Schemas & ERPNext Gateways)

**Purpose**: Establish Zod boundary schemas, ERPNext REST gateways, and Ghost sync helpers required by all user stories.

- [X] T005 Write domain schema unit tests in `src/modules/patients/domain/__tests__/portal-profile.types.test.ts` covering `PortalProfileSnapshotSchema`, `createUpdatePortalProfileSchema` (mobile, past DOB, optional patient fields, max lengths), and `createChangePortalPasswordSchema` (policy, mismatch, current/new equality)
- [X] T006 Implement `PortalProfileSnapshotSchema`, `createUpdatePortalProfileSchema`, `createChangePortalPasswordSchema`, and sync result types in `src/modules/patients/domain/portal-profile.types.ts`
- [X] T007 [P] Extend `ERPNextCustomerGateway` with `getCustomerById` and `updateCustomerProfile` (`customer_name`, `mobile_no`, `territory`) in `src/modules/patients/infrastructure/erpnext-customer.gateway.ts`
- [X] T008 [P] Extend `ERPNextPatientGateway` with `updatePatientDemographics` (`patient_name`, `first_name`, `mobile`, `country`, `dob`, `sex`, `blood_group`, `marital_status`, `occupation`) in `src/modules/patients/infrastructure/erpnext-patient.gateway.ts`
- [X] T009 [P] Extend `ERPNextAddressGateway` with `findPrimaryAddressForEntity` and idempotent fail-loud `upsertPrimaryAddress` (`PUT` existing `addressDocName` or `POST` new) in `src/modules/patients/infrastructure/erpnext-address.gateway.ts`
- [X] T010 [P] Create `ERPNextUserGateway` (`updateUserDisplayName`, `verifyCurrentPassword`, `updateUserPassword`) in `src/modules/patients/infrastructure/erpnext-user.gateway.ts` and optional `updateGhostMemberName` helper in `src/lib/ghost/admin.ts`

**Checkpoint**: Domain schemas & ERPNext gateways validated with unit tests.

---

## Phase 3: User Story 1 & 4 - Unified Profile Hydration, Display & Session Ownership (Priority: P1) 🎯 MVP

**Goal**: Hydrate full `PortalProfileSnapshot` server-side for both Customer-only users and active Patients, and render `PortalAccountCard` inside `#tab-profile` with immutable identifiers and action buttons.

**Independent Test**: Load `/` as a Customer and as a Patient; verify `PortalAccountCard` displays accurate backend fields, read-only identifiers, and triggers without creating an unintended `Patient` record.

- [X] T011 [P] [US1] Write unit tests for `getPortalProfileSnapshot` (Customer-only vs. Patient + primary Address resolution) and `updatePortalProfile` per-target sync in `src/modules/patients/application/__tests__/portal-profile.service.test.ts`
- [X] T012 [US1] Implement pure server hydration (`getPortalProfileSnapshot`) and multi-target sync orchestrator (`updatePortalProfile`) in `src/modules/patients/application/portal-profile.service.ts`
- [X] T013 [US1] Update `src/app/page.tsx` (`HomePage`) to hydrate `portalProfile` via `getPortalProfileSnapshot` for both Patient and Customer-only sessions and pass it to `UnifiedPortalApp`
- [X] T014 [US1] Build `PortalAccountCard` (`src/components/portal/PortalAccountCard.tsx`) styled in Nutrishift light clinical tokens with AR/EN support, Customer vs. Patient field layout, Demo Mode guard, and Edit Profile / Change Password triggers
- [X] T015 [US1] Wire `PortalAccountCard` into `UnifiedPortalApp.tsx` `#tab-profile` for both Customer and Patient views

**Checkpoint**: Both Customer and Patient users view their complete profile summary card on `#tab-profile`.

---

## Phase 4: User Story 2 & 4 - Self-Service Profile & Address Editing (Priority: P1)

**Goal**: Enable authenticated Customer and Patient users to edit their profile and residence address with Zod validation, session-derived identity ownership, idempotent `Address` upsert, cache invalidation, and JWT name refresh.

**Independent Test**: Submit valid and invalid edits through `updatePortalProfileAction` and `ProfileEditModal`; confirm `User`, `Customer`, `Patient` (when present), and `Address` update cleanly while unauthenticated/forged IDs are rejected.

- [X] T016 [P] [US2] Write Server Action tests for `updatePortalProfileAction` and `changePortalPasswordAction` (auth guard, session-derived target IDs, rate limit, field errors, per-target failure propagation) in `src/modules/patients/application/__tests__/portal-profile.actions.test.ts`
- [X] T017 [US2] Implement `updatePortalProfileAction` and `changePortalPasswordAction` in `src/actions/portal-profile.ts` using `auth()`, `checkRateLimit`, `formatZodError`, `extractZodFieldErrors`, `revalidateTag`, and `revalidatePath`
- [X] T018 [US2] Update `src/auth.config.ts` `jwt` callback to support `trigger === 'update'` for refreshing `token.name`
- [X] T019 [P] [US2] Write React Testing Library tests for `ProfileEditModal` (Customer vs. Patient fields, canonical `PhoneNumberField` / `LocationCascadeFields` / `DateInput` / `GenderSelectorField`, inline Zod errors, AR/EN rendering) in `src/components/portal/__tests__/ProfileEditModal.test.tsx`
- [X] T020 [US2] Build `ProfileEditModal` (`src/components/portal/ProfileEditModal.tsx`) using `react-hook-form`, `zodResolver`, canonical shared controls, and Nutrishift light clinical modal design
- [X] T021 [US2] Wire `ProfileEditModal` into `UnifiedPortalApp.tsx` with `router.refresh()` and immediate snapshot state update on save

**Checkpoint**: Self-service profile & address editing works end-to-end for Customers and Patients.

---

## Phase 5: User Story 3 - Authenticated Password Change (Priority: P2)

**Goal**: Allow signed-in portal users to change their password after verifying their current password, with live strength guidance and rate limiting.

**Independent Test**: Submit wrong current password, weak password, mismatched confirmation, and valid password change via `ChangePasswordModal` and `changePortalPasswordAction`.

- [X] T022 [P] [US3] Write React Testing Library tests for `ChangePasswordModal` in `src/components/portal/__tests__/ChangePasswordModal.test.tsx`
- [X] T023 [US3] Build `ChangePasswordModal` (`src/components/portal/ChangePasswordModal.tsx`) reusing `PasswordStrengthMeter` and Nutrishift light clinical modal styling
- [X] T024 [US3] Wire `ChangePasswordModal` into `UnifiedPortalApp.tsx` from `PortalAccountCard`

**Checkpoint**: Password change works securely with current-password verification and strength validation.

---

## Phase 6: Polish & Verification Gate

**Purpose**: Verify clean code, test coverage, lint, type-check, and production build across the entire repository.

- [X] T025 Review all new/modified files for `strict: true`, zero `any`, functions ≤ 20 lines (extract helpers where needed), max nesting ≤ 3, no hardcoded strings, and update `UnifiedPortalApp` tests
- [X] T026 Run targeted Vitest suites (`pnpm vitest run ...`) and full verification (`pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`) — note: 2 unrelated pre-existing failures in `src/modules/service-reports/`
- [X] T027 Mark all completed tasks `[X]` in `specs/096-portal-profile-management/tasks.md` and report summary with file links
