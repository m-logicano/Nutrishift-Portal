# Tasks: In-App Notification Broadcasting Studio & Navigation Hub

**Input**: Design documents from `/specs/022-notification-broadcast-hub/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  

---

## Format: `- [ ] [TaskID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story identifier (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Strictly organized by user story for independent implementation and testability

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Database schema creation, shared types, and centralized copy/config setup.

- [X] T001 Setup MariaDB table schema for `notification_broadcasts` and add `broadcast_id` column to `in_app_notifications` in `src/server/db/schema.ts`
- [X] T002 [P] Define `CohortFilterCriteriaSchema` and `SendBroadcastInputSchema` in `src/modules/notifications/domain/broadcast.types.ts`
- [X] T003 [P] Add Arabic and English localized copy for Broadcast Studio and Hub navigation in `src/copy/notifications.ar.ts` and `src/copy/notifications.en.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Persistence repository, cohort filter engine, and server action scaffolding.

- [X] T004 Implement `NotificationBroadcastRepository` with parameterized queries for creating and querying broadcasts in `src/modules/notifications/infrastructure/notification-broadcast.repo.ts`
- [X] T005 [P] Implement `CohortFilterService` mapping filter criteria to ERPNext patient queries and audience estimation in `src/modules/notifications/application/cohort-filter.service.ts`
- [X] T006 Implement batch insertion and async Redis SSE fan-out helper in `src/modules/notifications/application/broadcast.service.ts`

**Checkpoint**: Foundation ready - user story implementation can begin.

---

## Phase 3: User Story 1 - Targeted In-App Notification Broadcast Studio (Priority: P1) 🎯 MVP

**Goal**: Dedicated composer studio at `/admin/notifications/broadcast` allowing staff to filter recipients by characteristics (tier, doctor, gender, active status, search), preview live recipient counts, compose notifications with category/priority/action URLs, and dispatch them into target inboxes via Redis SSE.

**Independent Test**:
Navigate to `/admin/notifications/broadcast`, select a cohort, verify real-time estimated audience count updates, submit a test broadcast, and verify records in `in_app_notifications` with `broadcast_id`.

### Tests for User Story 1
- [X] T007 [P] [US1] Unit test for cohort filter criteria matching and audience count calculation in `test/modules/notifications/cohort-filter.test.ts`
- [X] T008 [P] [US1] Integration test for broadcast batch insertion and Redis SSE publishing in `test/modules/notifications/broadcast-service.test.ts`

### Implementation for User Story 1
- [X] T009 [P] [US1] Build `CohortFilterSelector.tsx` characteristic filter component in `src/components/notifications/CohortFilterSelector.tsx`
- [X] T010 [P] [US1] Build `NotificationBroadcastForm.tsx` composer component with live count estimation and deep link input in `src/components/notifications/NotificationBroadcastForm.tsx`
- [X] T011 [US1] Implement Next.js Server Actions `estimateAudienceAction` and `sendNotificationBroadcastAction` in `src/actions/notifications.ts`
- [X] T012 [US1] Build `NotificationBroadcastView.tsx` and register App Router route at `src/app/admin/notifications/broadcast/page.tsx`

**Checkpoint**: User Story 1 is fully functional and testable independently.

---

## Phase 4: User Story 2 - Dual Sidebar Navigation & Header Bell Integration (Priority: P1)

**Goal**: Expose "مركز الاتصالات" and "مركز الإشعارات" as primary categories with nested sub-routes in desktop and mobile sidebars, and mount `NotificationBell` in `AdminLayout` top header.

**Independent Test**:
Open clinic console on desktop and mobile. Verify both categories appear with icons and nested sub-items. Click sub-items to verify active route indicators. Verify notification bell renders in the top bar with live SSE count.

### Tests for User Story 2
- [X] T013 [P] [US2] Component test verifying sidebar navigation categories, sub-items, and active state in `test/components/AdminSidebar.test.tsx`

### Implementation for User Story 2
- [X] T014 [US2] Mount `NotificationBell` in `src/app/admin/layout.tsx` top bar with authenticated staff ID
- [X] T015 [US2] Add `communications-hub` (4 sub-items) and `notifications-hub` (4 sub-items) navigation groups to `src/components/admin/AdminSidebar.tsx`
- [X] T016 [P] [US2] Update `src/components/admin/MobileNavDrawer.tsx` to include both primary hubs and sub-routes for mobile screens
- [X] T017 [P] [US2] Build `NotificationsInboxView.tsx` and register inbox route at `src/app/admin/notifications/page.tsx`
- [X] T018 [P] [US2] Build `NotificationPreferencesView.tsx` and register preferences route at `src/app/admin/notifications/preferences/page.tsx`

**Checkpoint**: Both navigation hubs and header notification bell are active and accessible across the entire console.

---

## Phase 5: User Story 3 - Sent Notifications & Read Telemetry Ledger (Priority: P2)

**Goal**: Sent broadcast ledger at `/admin/notifications/sent` showing past broadcasts, total delivered, read rate percentage, and recipient drill-down.

**Independent Test**:
Send a broadcast to test users. Mark some as read. Navigate to `/admin/notifications/sent` and verify the ledger accurately displays recipient count and read percentage.

### Tests for User Story 3
- [X] T019 [P] [US3] Integration test verifying broadcast read aggregation query and telemetry calculation in `test/modules/notifications/broadcast-ledger.test.ts`

### Implementation for User Story 3
- [X] T020 [US3] Implement `listBroadcastsAction` and `getBroadcastRecipientsAction` in `src/actions/notifications.ts`
- [X] T021 [US3] Build `NotificationSentLedgerView.tsx` displaying sent broadcasts with read rate progress bars in `src/views/notifications/NotificationSentLedgerView.tsx`
- [X] T022 [US3] Register App Router route for sent broadcasts ledger at `src/app/admin/notifications/sent/page.tsx`

**Checkpoint**: Broadcast history and read rate tracking functional.

---

## Phase 6: User Story 4 - App Router Normalization & Communications Sub-Routes (Priority: P2)

**Goal**: Relocate misplaced files from `src/app/(dashboard)/admin/communications/` to standard `src/app/admin/communications/` so they inherit `AdminLayout`, and build campaigns and message delivery logs views.

**Independent Test**:
Navigate to `/admin/communications/chat`, `/admin/communications/campaigns`, `/admin/communications/logs`, and `/admin/communications/providers`. Verify all load inside `AdminLayout` with sidebar and top bar.

### Implementation for User Story 4
- [X] T023 [US4] Move chat and provider routes from `src/app/(dashboard)/admin/communications/` to `src/app/admin/communications/` and delete `src/app/(dashboard)/`
- [X] T024 [P] [US4] Build `CampaignsLedgerView.tsx` with campaign status filters and create modal trigger in `src/views/communications/CampaignsLedgerView.tsx`
- [X] T025 [P] [US4] Build `CommunicationLogsView.tsx` displaying outbound delivery audit log in `src/views/communications/CommunicationLogsView.tsx`
- [X] T026 [US4] Register App Router routes for `src/app/admin/communications/campaigns/page.tsx` and `src/app/admin/communications/logs/page.tsx`
- [X] T027 [US4] Create redirect page from `src/app/admin/communications/page.tsx` to `/admin/communications/chat`

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Quality gate compliance, end-to-end verification, and documentation.

- [X] T028 Run quickstart validation scenarios from `specs/022-notification-broadcast-hub/quickstart.md`
- [X] T029 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
- [X] T030 [P] Update module documentation in `src/modules/notifications/README.md` and `src/modules/communications/README.md`

---

## Dependencies & Execution Order

- **Phase 1 (Setup)**: Can start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1. Blocks all User Stories.
- **Phase 3 (User Story 1 - Broadcast Studio)**: Depends on Phase 2. Forms the core broadcasting MVP.
- **Phase 4 (User Story 2 - Navigation & Bell)**: Depends on Phase 2. Can be built in parallel with Phase 3.
- **Phase 5 (User Story 3 - Sent Ledger)**: Depends on Phase 3.
- **Phase 6 (User Story 4 - Communications Relocation)**: Can run in parallel with Phase 3/4.
- **Phase 7 (Polish)**: Runs after all user stories complete.
