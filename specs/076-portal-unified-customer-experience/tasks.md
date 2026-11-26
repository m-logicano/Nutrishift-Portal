# Tasks: Unified Customer Experience in Main Portal Shell

**Input**: Design documents from `/specs/076-portal-unified-customer-experience/`  
**Prerequisites**: [plan.md](plan.md) (required), [spec.md](spec.md) (required), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/)

---

## Phase 1: Setup & Centralized Copy

**Purpose**: Establish type contracts and centralized copy dictionaries (Principle II)

- [x] T001 [P] Create Arabic customer copy dictionary in `src/copy/portal-customer.ar.ts`
- [x] T002 [P] Create English customer copy dictionary in `src/copy/portal-customer.en.ts`
- [x] T003 Export customer copy mappings through `src/copy/index.ts` or portal dictionary bindings

---

## Phase 2: Foundational Components & Contracts

**Purpose**: Reusable customer portal section and props contract

- [x] T004 [P] Implement `src/components/portal/CustomerHubSection.tsx` utilizing native portal styling (`gh-portal-hero-card`, `gh-portal-card`, gold/emerald palette)
- [x] T005 [P] Add contract tests for `CustomerHubStateSchema` in `test/portal/portal-customer-contract.test.ts`
- [x] T006 Update `UnifiedPortalAppProps` in `src/components/portal/UnifiedPortalApp.tsx` to include `isCustomer?: boolean` and `customerId?: string`

**Checkpoint**: Foundational customer section ready for integration into the portal shell.

---

## Phase 3: User Story 1 & 2 - Unified Customer Portal Shell & Hub Dashboard (Priority: P1) 🎯 MVP

**Goal**: Deliver a cohesive customer experience inside the official Nutrishift portal shell with tailored Hub action cards.

**Independent Test**: Sign in as a customer; verify that the page renders the official portal Header, Sidebar, Dock, and Footer, and the Hub tab displays the Customer Welcome Hero and 3 action cards.

- [x] T007 [US1] Remove standalone `CustomerWelcomeHub` early return in `src/app/page.tsx`
- [x] T008 [US1] Pass `isCustomer={!patientId || rawUser?.kind === 'customer'}` and `customerId` to `UnifiedPortalApp` in `src/app/page.tsx`
- [x] T009 [US2] Integrate `CustomerHubSection` inside `src/components/portal/UnifiedPortalApp.tsx` under `tab-hub` when `isCustomer` is true
- [x] T010 [US2] Connect "تفعيل الملف الطبي مجاناً" button to launch `ApplyAsPatientDialog` inside `UnifiedPortalApp.tsx`
- [x] T011 [US2] Wire "دخول مكتبة الكتب المجانية" to Ghost SSO and "حجز موعد جلسة علاجية" to `/book`
- [x] T012 [P] [US1] Unit test customer portal rendering in `src/components/portal/__tests__/UnifiedPortalApp-customer.test.tsx`

**Checkpoint**: MVP Complete - Customers navigate the authentic Nutrishift portal with tailored Hub cards.

---

## Phase 4: User Story 3 - Graceful Guidance on Measurements/Profile Tab (Priority: P2)

**Goal**: Guide customers arriving at the Measurements tab to activate their medical profile rather than presenting a broken or confusing empty chart.

**Independent Test**: Navigate to the `profile` tab as a customer; verify the informational onboarding card appears with a working button to open `ApplyAsPatientDialog`.

- [x] T013 [US3] Add customer onboarding notice inside `tab-profile` of `src/components/portal/UnifiedPortalApp.tsx` when `isCustomer` is true
- [x] T014 [US3] Attach CTA button on `profile` tab to open `ApplyAsPatientDialog`
- [x] T015 [P] [US3] Unit test customer profile tab guidance in `src/components/portal/__tests__/UnifiedPortalApp-customer.test.tsx`

**Checkpoint**: Both Hub and Profile tabs gracefully handle the customer persona.

---

## Phase 5: User Story 4 - Seamless Promotion to Patient Workspace (Priority: P1)

**Goal**: Ensure smooth elevation from customer to patient upon completing `ApplyAsPatientDialog`.

**Independent Test**: Submit `ApplyAsPatientDialog`; verify session refresh and transition to active Patient dashboard.

- [x] T016 [US4] Verify `ApplyAsPatientDialog` callback triggers page reload and promotes JWT token to `patient`
- [x] T017 [US4] Deprecate or retire standalone `src/components/portal/CustomerWelcomeHub.tsx` to prevent code duplication

---

## Phase 6: Polish & Verification Gate

**Purpose**: Quality assurance and automated verification across the entire project

- [x] T018 Run `pnpm lint` and resolve any ESLint warnings on modified files
- [x] T019 Run `pnpm type-check` and confirm 0 TypeScript errors
- [x] T020 Run `pnpm test` to verify all unit & integration test suites pass
- [x] T021 Run `pnpm build` to confirm production build succeeds
- [x] T022 Validate manual quickstart scenarios against `specs/076-portal-unified-customer-experience/quickstart.md`
