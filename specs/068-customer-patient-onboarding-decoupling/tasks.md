# Tasks: Customer Registration & Patient Onboarding Decoupling

**Input**: Design documents from `specs/068-customer-patient-onboarding-decoupling/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/apply-as-patient.contract.ts`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verification of contract schemas and shared i18n dictionary keys

- [x] T001 [P] Verify and export intake schemas in `src/modules/patients/domain/patient.types.ts` matching `contracts/apply-as-patient.contract.ts`
- [x] T002 [P] Add localized copy keys for customer patient intake and financial sub-tabs in `src/lib/i18n/dictionaries.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core auth decoupling and session promotion infrastructure (blocks user story flows)

- [x] T003 [P] Decouple Google Auth sync from auto-patient creation in `src/lib/auth/google-sync.ts` by resolving/provisioning Customer only
- [x] T004 [P] Update NextAuth JWT callback in `src/auth.config.ts` to detect newly created patients on reload and promote session claims (`kind: 'patient'`, `role: 'free'`, `patient_id`)
- [x] T005 Create automated tests for decoupled Google auth and session promotion in `src/lib/auth/__tests__/google-sync-decoupled.test.ts`

---

## Phase 3: User Story 1 - Decoupled Customer Registration & Customer Hub (Priority: P1) 🎯 MVP

**Goal**: Newly registered users remain pure Customers without a `PAT-` ID and land on the `CustomerWelcomeHub` with working navigation and Sign Out.

**Independent Test**: Sign up a new user via Credentials or Google; verify they receive a customer account, `patient_id` is empty, kind is `customer`, and they land on `CustomerWelcomeHub` with no patient medical data displayed.

### Tests for User Story 1
- [x] T006 [P] [US1] Unit test for Customer Welcome Hub layout, greeting, and sign-out button in `src/components/portal/__tests__/CustomerWelcomeHub.test.tsx`

### Implementation for User Story 1
- [x] T007 [P] [US1] Update `src/components/portal/CustomerWelcomeHub.tsx` to display user email, greeting, graceful name fallback, and functional `handleSignOut` button
- [x] T008 [US1] Update `src/app/page.tsx` to pass `userEmail` and `customerId` props to `CustomerWelcomeHub` when `!patientId || rawUser?.kind === 'customer'`

**Checkpoint**: User Story 1 is fully functional: customers remain on the welcome hub with zero medical data exposure and full sign-out capabilities.

---

## Phase 4: User Story 2 - "Apply as Patient" & Free Tier Activation (Priority: P1)

**Goal**: An authenticated customer can submit a profile completion form to create their medical record, receive a `PAT-` ID, and transition to the Free tier patient portal.

**Independent Test**: Log in as a customer, submit the intake form with valid clinical data, verify ERPNext Patient is created with `custom_subscription_tier: 'free'`, and verify immediate access to `UnifiedPortalApp` with measurement tracking unlocked.

### Tests for User Story 2
- [x] T009 [P] [US2] Contract and unit tests for `applyAsPatientAction` in `src/modules/patients/application/__tests__/apply-as-patient.action.test.ts`
- [x] T010 [P] [US2] Component tests for Patient Intake Dialog in `src/components/portal/__tests__/ApplyAsPatientDialog.test.tsx`

### Implementation for User Story 2
- [x] T011 [US2] Implement `applyAsPatientAction` in `src/modules/patients/application/apply-as-patient.action.ts` validating inputs, creating ERPNext Patient with `custom_subscription_tier: 'free'`, and returning `patientId`
- [x] T012 [P] [US2] Create `src/components/portal/ApplyAsPatientDialog.tsx` collecting Name, Sex, DOB, Mobile, Country, City, and optional medical notes with live Zod validation
- [x] T013 [US2] Wire "فتح وتفعيل الملف الطبي (مجاناً)" hero action and modal in `src/components/portal/CustomerWelcomeHub.tsx` to trigger `applyAsPatientAction` and reload upon success

**Checkpoint**: User Story 2 is complete: customers can seamlessly onboard as patients on the Free tier without paying for a plan.

---

## Phase 5: User Story 3 - Remove Redundant Plan Banner Div (Priority: P2)

**Goal**: Clean up `tab-packages` in `UnifiedPortalApp.tsx` by deleting the redundant `.gh-active-plan-banner` and removing legacy demo fallbacks.

**Independent Test**: Render `UnifiedPortalApp` with an active patient; verify `.gh-active-plan-banner` does not exist in the DOM.

### Implementation for User Story 3
- [x] T014 [US3] Delete `<div className="gh-active-plan-banner">...</div>` (lines 1106–1143) from `src/components/portal/UnifiedPortalApp.tsx` and eliminate `#NS-9842` fallback in `src/components/layout/Header.tsx`
- [x] T015 [US3] Update any tests in `src/components/portal/__tests__/UnifiedPortalApp-empty-vitals.test.tsx` that assert on `.gh-active-plan-banner` markup

**Checkpoint**: Redundant, useless banner text is permanently eliminated.

---

## Phase 6: User Story 4 - Split Subscriptions and Receipts into Two Tabs (Priority: P2)

**Goal**: In `UnifiedPortalApp.tsx`, split the single invoices table into two dedicated segmented tabs: Subscriptions & Care Plans vs Invoices & Receipts.

**Independent Test**: View the billing card in `UnifiedPortalApp`; switch between "Subscriptions" and "Invoices & Receipts" tabs, verifying correct views and actions.

### Tests for User Story 4
- [x] T016 [P] [US4] Component test for financial segmented tabs in `src/components/portal/__tests__/UnifiedPortalApp-financial-tabs.test.tsx`

### Implementation for User Story 4
- [x] T017 [US4] Add sub-tab state (`'subscriptions' | 'receipts'`) and segmented button controls inside the billing card in `src/components/portal/UnifiedPortalApp.tsx`
- [x] T018 [US4] Implement the Subscriptions sub-tab panel in `src/components/portal/UnifiedPortalApp.tsx` showing active plan / Free Tier status badge, assigned doctor, and "Upgrade Plan" scroll action
- [x] T019 [US4] Implement the Invoices & Receipts sub-tab panel in `src/components/portal/UnifiedPortalApp.tsx` showing the verified tax invoices table and "معاينة 📄" button

**Checkpoint**: Financial card is cleanly bifurcated into continuous subscriptions and discrete tax receipts.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verification gate and documentation cleanup

- [x] T020 Run full end-to-end scenarios described in `specs/068-customer-patient-onboarding-decoupling/quickstart.md`
- [x] T021 Run verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
