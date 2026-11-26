# Tasks: 071 - Full Subscription Lifecycle Management, Portal-Website Decoupling, Admin Activation, and Doctor Cockpit Visibility

**Input**: Design documents from `specs/071-subscription-lifecycle-management/`  
**Prerequisites**: [spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/071-subscription-lifecycle-management/spec.md), [plan.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/071-subscription-lifecycle-management/plan.md), [research.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/071-subscription-lifecycle-management/research.md), [data-model.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/071-subscription-lifecycle-management/data-model.md), [contracts/](file:///c:/wamp64/www/Nutrishift-Portal/specs/071-subscription-lifecycle-management/contracts/)  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Configuration constants, centralized copy, and domain schemas for the subscription lifecycle.

- [x] T001 Create subscription configuration with `NEXT_PUBLIC_BUSINESS_WEBSITE_URL`, SLA response hours, and warning thresholds in `src/config/subscriptions.ts`
- [x] T002 [P] Centralize Arabic and English subscription status copy, badge labels, and email templates in `src/copy/subscriptions.ar.ts` and `src/copy/subscriptions.en.ts`
- [x] T003 [P] Define `SubscriptionTelemetry`, `PlanTier`, `SubscriptionStatus`, and Zod validation schemas in `src/modules/subscriptions/domain/subscription.types.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core calculation engine, Redis persistence, and ERPNext integration gateway that MUST be complete before user stories can execute.

- [x] T004 Implement deterministic date and telemetry math in `src/modules/subscriptions/domain/subscription-telemetry.ts` calculating days remaining anchored to `Africa/Cairo` and resolving `active`, `expiring_soon` (<= 7 days), or `expired`
- [x] T005 [P] Create Redis repository methods for manual payment requests and subscriber telemetry in `src/modules/subscriptions/infrastructure/redis-subscription.repo.ts`
- [x] T006 [P] Implement ERPNext subscription gateway in `src/modules/subscriptions/infrastructure/erpnext-subscription.gateway.ts` for updating `Patient.custom_subscription_tier`, `Patient.custom_subscription_expires_at`, and creating GL `Sales Invoice` + `Payment Entry` records
- [x] T007 Add unit test suite for subscription telemetry calculation and state transitions in `src/modules/subscriptions/domain/__tests__/subscription-telemetry.test.ts`

---

## Phase 3: User Story 1 - Marketing Decoupling & DRY Single Source of Truth (Priority: P1) 🎯 MVP

**Goal**: Remove duplicate static marketing package cards from `Nutrishift-Portal` and render an engaging CTA linking to `Nutrishift-Business-Website` (`/packages`).

**Independent Test**: Navigate to the portal home. Verify that static marketing package cards are removed, and the `MarketingRedirectBanner` directs the user to `NEXT_PUBLIC_BUSINESS_WEBSITE_URL/packages` in a new tab.

### Implementation for User Story 1

- [x] T008 [P] [US1] Build `MarketingRedirectBanner.tsx` in `src/components/subscriptions/MarketingRedirectBanner.tsx` featuring brand typography, benefits overview, and external CTA button
- [x] T009 [US1] Replace redundant marketing package showcase in `src/components/portal/UnifiedPortalApp.tsx` with `MarketingRedirectBanner`
- [x] T010 [US1] Add unit test for marketing redirect link and UTM parameters in `src/components/subscriptions/__tests__/MarketingRedirectBanner.test.tsx`

**Checkpoint**: User Story 1 is functional: portal is decoupled from marketing packages, restoring `Nutrishift-Business-Website` as the SSOT.

---

## Phase 4: User Story 2 - Patient Portal Subscription Dashboard & Telemetry (Priority: P1)

**Goal**: Display active membership telemetry (tier badge, countdown pill, daily AI tokens, and renewal buttons) to authenticated subscribers on the portal home.

**Independent Test**: Log in as a patient with an active `vip` subscription. Verify the portal displays the VIP badge, days remaining (`باقي 18 يوم`), daily AI token usage meter, and renewal/upgrade action buttons.

### Implementation for User Story 2

- [x] T011 [P] [US2] Build `SubscriptionCountdownPill.tsx` in `src/components/subscriptions/SubscriptionCountdownPill.tsx` displaying formatted remaining days with warning styling if $\le 7$ days
- [x] T012 [P] [US2] Build `PatientSubscriptionCard.tsx` in `src/components/portal/PatientSubscriptionCard.tsx` displaying plan tier, status, validity countdown, daily AI token meter, and WhatsApp SLA
- [x] T013 [US2] Create `getPatientSubscriptionTelemetryAction` in `src/actions/subscriptions.ts` validating patient session and querying cached telemetry
- [x] T014 [US2] Mount `PatientSubscriptionCard` on the portal dashboard in `src/components/portal/UnifiedPortalApp.tsx` for authenticated subscribers
- [x] T015 [US2] Add unit test for `PatientSubscriptionCard` rendering across active, expiring, and free tiers in `src/components/portal/__tests__/PatientSubscriptionCard.test.tsx`

**Checkpoint**: User Story 2 is functional: patients see their real-time subscription status, expiration countdown, and benefits.

---

## Phase 5: User Story 3 - Admin Subscriptions Hub & Manual Payment Review/Activation (Priority: P1)

**Goal**: Provide clinic administrators with a dedicated hub at `/admin/subscriptions` to review submitted InstaPay/Vodafone Cash receipts, click "Approve & Activate", update ERPNext, and notify patients.

**Independent Test**: Submit a manual payment request. Navigate to `/admin/subscriptions/pending`. Click "Approve & Activate", select 1 month duration. Verify ERPNext patient tier and expiry update, Sales Invoice is created, and WhatsApp notification is enqueued.

### Implementation for User Story 3

- [x] T016 [P] [US3] Create `activateSubscriptionAction` and `rejectSubscriptionAction` in `src/actions/subscriptions.ts` with validation against `ActivateSubscriptionActionPayloadSchema` and `RejectSubscriptionActionPayloadSchema`
- [x] T017 [US3] Build `ActivateSubscriptionModal.tsx` in `src/components/admin/subscriptions/ActivateSubscriptionModal.tsx` to confirm duration (1/3/6/12 months), pricing, and GL ledger accounts
- [x] T018 [US3] Build `PendingPaymentsQueueView.tsx` in `src/components/admin/subscriptions/PendingPaymentsQueueView.tsx` displaying submitted receipts, patient contact details, and review actions
- [x] T019 [US3] Build `ActiveSubscriptionsLedgerView.tsx` in `src/components/admin/subscriptions/ActiveSubscriptionsLedgerView.tsx` with searchable table, status filters (Active, Expiring $\le 7$d, Expired), and expiry sorting
- [x] T020 [US3] Create nested App Router screens at `src/app/admin/subscriptions/layout.tsx`, `src/app/admin/subscriptions/page.tsx`, `src/app/admin/subscriptions/pending/page.tsx`, and `src/app/admin/subscriptions/active/page.tsx`
- [x] T021 [US3] Add "Subscriptions" navigation item in `src/components/admin/AdminSidebar.tsx` and `src/components/admin/MobileNavDrawer.tsx`
- [x] T022 [US3] Add end-to-end integration test for admin manual payment approval and ERPNext invoice synchronization in `src/actions/__tests__/admin-subscription-activation.test.ts`

**Checkpoint**: User Story 3 is functional: clinic admins can review and activate manual subscriptions in one click.

---

## Phase 6: User Story 4 - Doctor Shift Cockpit & Queue Card Subscription Visibility (Priority: P1)

**Goal**: Display color-coded subscription badges, expiration countdowns, and care SLA alerts on patient cards across Doctor Shift Cockpit, Daily Queue, and Patient Quick Cards.

**Independent Test**: Open `DoctorShiftCockpit` or `PatientQuickCardModal` for a patient with an active VIP subscription expiring in 4 days. Verify that a Gold VIP badge displays alongside an amber warning dot `ينتهي خلال 4 أيام`.

### Implementation for User Story 4

- [x] T023 [P] [US4] Build unified `SubscriptionStatusBadge.tsx` in `src/components/subscriptions/SubscriptionStatusBadge.tsx` with color-coded tier themes (Gold VIP, Purple Intensive, Emerald Starter, Gray Free) and pulsing amber warning dot for $\le 7$ days
- [x] T024 [US4] Integrate `SubscriptionStatusBadge` into `CareSessionCard.tsx` in `src/components/admin/care/CareSessionCard.tsx`
- [x] T025 [US4] Integrate `SubscriptionStatusBadge` into `PatientQuickCardModal.tsx` in `src/components/admin/PatientQuickCardModal.tsx` under patient header and Care tab
- [x] T026 [US4] Add subscription tier and expiration column/pill to `PatientDirectoryTable.tsx` in `src/components/admin/PatientDirectoryTable.tsx`
- [x] T027 [US4] Add unit tests for `SubscriptionStatusBadge` rendering in `src/components/subscriptions/__tests__/SubscriptionStatusBadge.test.tsx`

**Checkpoint**: User Story 4 is functional: doctors have instant visibility into patient subscription tier, validity, and care SLAs.

---

## Phase 7: User Story 5 - Automated Subscription Telemetry & Expiry State Machine (Priority: P2)

**Goal**: Automate transition from `active` to `expiring_soon` to `expired`, revoking premium entitlements gracefully when subscriptions lapse.

**Independent Test**: Query entitlements for a patient whose `expires_at` was yesterday. Verify status evaluates to `expired`, falling back to `free` capabilities and blocking AI tokens.

### Implementation for User Story 5

- [x] T028 [US5] Update `computeEntitlements` in `src/modules/subscriptions/entitlements.ts` to check `expires_at` and automatically revoke premium entitlements when expired
- [x] T029 [US5] Implement expiration extension logic in `activateSubscriptionService` so renewals add duration to existing `expires_at` rather than truncating remaining days
- [x] T030 [US5] Add unit test suite for mid-cycle renewals and expiry entitlement fallback in `src/modules/subscriptions/__tests__/subscription-expiration-lifecycle.test.ts`

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Audit logging, security hardening, and complete verification gate.

- [x] T031 Add audit logging via `logAudit` for all subscription activations, tier overrides, and manual rejections in `src/actions/subscriptions.ts`
- [x] T032 Invalidate cache tags (`patient-${patientId}`, `subscriptions`, `doctype-patient`) on all state transitions
- [x] T033 Run quickstart scenarios from `specs/071-subscription-lifecycle-management/quickstart.md`
- [x] T034 Execute full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    subgraph P1["Phase 1: Setup"]
        T001["T001: Config"]
        T002["T002: Copy"]
        T003["T003: Types"]
    end

    subgraph P2["Phase 2: Foundational"]
        T004["T004: Date & Telemetry Math"]
        T005["T005: Redis Repo"]
        T006["T006: ERPNext Gateway"]
        T007["T007: Telemetry Tests"]
    end

    subgraph P3["Phase 3: US1 - Marketing Decoupling"]
        T008["T008: MarketingRedirectBanner"]
        T009["T009: Decouple PortalApp"]
        T010["T010: Banner Test"]
    end

    subgraph P4["Phase 4: US2 - Patient Portal Dashboard"]
        T011["T011: Countdown Pill"]
        T012["T012: PatientSubscriptionCard"]
        T013["T013: Telemetry Action"]
        T014["T014: Mount on Portal"]
        T015["T015: Dashboard Test"]
    end

    subgraph P5["Phase 5: US3 - Admin Subscriptions Hub"]
        T016["T016: Activation Actions"]
        T017["T017: Activation Modal"]
        T018["T018: Pending Queue View"]
        T019["T019: Active Ledger View"]
        T020["T020: Nested Routes"]
        T021["T021: Sidebar Nav"]
        T022["T022: Admin E2E Test"]
    end

    subgraph P6["Phase 6: US4 - Doctor Cockpit Visibility"]
        T023["T023: SubscriptionStatusBadge"]
        T024["T024: CareSessionCard"]
        T025["T025: PatientQuickCard"]
        T026["T026: PatientDirectoryTable"]
        T027["T027: Badge Test"]
    end

    subgraph P7["Phase 7: US5 - Expiry State Machine"]
        T028["T028: Entitlements Gate"]
        T029["T029: Renewal Extension Math"]
        T030["T030: State Machine Test"]
    end

    subgraph P8["Phase 8: Polish"]
        T031["T031: Audit Logging"]
        T032["T032: Cache Tags Invalidation"]
        T033["T033: Quickstart Validation"]
        T034["T034: Verification Gate"]
    end

    P1 --> P2
    P2 --> P3
    P2 --> P4
    P2 --> P5
    P2 --> P6
    P5 --> P7
    P6 --> P7
    P3 --> P8
    P4 --> P8
    P5 --> P8
    P6 --> P8
    P7 --> P8
```
