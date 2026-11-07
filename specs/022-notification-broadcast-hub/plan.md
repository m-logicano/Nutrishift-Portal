# Implementation Plan: In-App Notification Broadcasting Studio & Navigation Hub

**Branch**: `022-notification-broadcast-hub` | **Date**: 2026-11-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/022-notification-broadcast-hub/spec.md`

---

## Summary

This feature resolves the missing UI integration for both the Notification Center and Communication Center. It registers both as first-class primary categories with sub-routes in the desktop sidebar (`AdminSidebar.tsx`) and mobile drawer (`MobileNavDrawer.tsx`), mounts the real-time notification bell globally in `AdminLayout.tsx`, relocates misplaced communication routes from `src/app/(dashboard)/` to standard App Router paths, and introduces the **In-App Notification Broadcast Studio** (`/admin/notifications/broadcast`) allowing clinic staff to compose and send targeted in-app notifications filtered and grouped by patient characteristics (subscription tier, assigned doctor, gender, active status, or specific individuals) backed by real-time SSE delivery and read rate analytics (`/admin/notifications/sent`).

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Lucide React, Zod, Radix UI  
**Storage**: MariaDB (`notification_broadcasts`, `in_app_notifications`), Redis 6379 (Pub/Sub SSE Broker)  
**Testing**: Vitest (`test/modules/notifications/broadcast-service.test.ts`, `test/components/AdminSidebar.test.tsx`)  
**Target Platform**: Responsive Web (Desktop Admin Console & Mobile Drawer)  
**Performance Goals**: Live audience estimation < 250ms, broadcast batch insert < 500ms for 1,000 recipients, SSE notification arrival < 300ms  
**Constraints**: Zero hardcoded strings/categories (use `src/config/notifications.ts` and `src/copy/notifications.ar.ts`), MariaDB `DATETIME` compliance (`YYYY-MM-DD HH:mm:ss`)

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Compliance Strategy | Status |
|---|---|---|
| **I. Fail Loud** | Validation errors in cohort filters or notification payloads reject immediately with explicit Arabic error messages. No silent error swallowing. | PASS |
| **II. No Hardcoded Values** | All labels, categories (`appointment`, `clinical`, `billing`, `system`, `general`), and priorities reside in `src/config/notifications.ts` and `src/copy/notifications.ar.ts`. | PASS |
| **III. Plan Before Act** | Design artifacts complete (`spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `plan.md`). Implementation requires user confirmation. | PASS |
| **IV. Non-Destructive External Integration** | Patient characteristics read from ERPNext via existing `patient-directory.ts` without modifying upstream DocTypes. | PASS |
| **V. SOLID Architecture & View-Component Separation** | Full views located in `src/views/notifications/` and `src/app/admin/notifications/`. Components in `src/components/` remain pure and reusable. Nested routes used instead of in-page query tabs. | PASS |
| **VI. Strict Type Safety** | Strict TypeScript, zero `any`, all server action payloads parsed via Zod schemas. | PASS |
| **VII. Quality Gate** | Complete verification command `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass. | PASS |

---

## Project Structure

### Documentation (this feature)

```text
specs/022-notification-broadcast-hub/
├── spec.md              # Requirements & User Stories
├── research.md          # Architectural decisions & evaluation
├── data-model.md        # DB schemas & Zod definitions
├── contracts/           # Service & action contracts
│   └── broadcast-service.contract.ts
├── quickstart.md        # End-to-end verification scenarios
└── plan.md              # This file
```

### Source Code Layout

```text
src/
├── actions/
│   ├── notifications.ts                    # Broadcast dispatch, feed, preferences
│   └── communications.ts                   # Chat, logs, BYOK accounts
├── app/
│   └── admin/
│       ├── layout.tsx                      # Mounts NotificationBell in header
│       ├── communications/                 # Relocated from (dashboard)
│       │   ├── page.tsx                    # Redirect to /chat
│       │   ├── chat/page.tsx               # DoctorPatientChatView
│       │   ├── campaigns/page.tsx          # CampaignsLedgerView
│       │   ├── logs/page.tsx               # CommunicationLogsView
│       │   └── providers/page.tsx          # ProviderAccountsView
│       └── notifications/
│           ├── page.tsx                    # NotificationsInboxView
│           ├── broadcast/page.tsx          # NotificationBroadcastView (Cohort Studio)
│           ├── sent/page.tsx               # NotificationSentLedgerView
│           └── preferences/page.tsx        # NotificationPreferencesView
├── components/
│   ├── admin/
│   │   ├── AdminSidebar.tsx                # Adds communications & notifications groups
│   │   └── MobileNavDrawer.tsx             # Adds mobile nav links
│   └── notifications/
│       ├── NotificationBell.tsx            # Global header bell
│       ├── NotificationDrawer.tsx          # Slide-out real-time drawer
│       ├── NotificationBroadcastForm.tsx   # Cohort criteria & message composer
│       └── CohortFilterSelector.tsx        # Filter pills & characteristic picker
├── modules/
│   └── notifications/
│       ├── application/
│       │   └── broadcast.service.ts        # Audience estimator & batch dispatcher
│       └── infrastructure/
│           └── notification-broadcast.repo.ts # DB persistence for broadcasts
└── views/
    ├── communications/
    │   ├── CampaignsLedgerView.tsx
    │   └── CommunicationLogsView.tsx
    └── notifications/
        ├── NotificationBroadcastView.tsx
        ├── NotificationsInboxView.tsx
        ├── NotificationSentLedgerView.tsx
        └── NotificationPreferencesView.tsx
```

---

## Implementation Phases

### Phase 1: Route Normalization & Clean Architecture
- Relocate files from `src/app/(dashboard)/admin/communications/` to `src/app/admin/communications/`.
- Remove orphaned `src/app/(dashboard)/` folder.
- Ensure all communications routes inherit `AdminLayout` and auth guards.

### Phase 2: Dual Sidebar Navigation Integration
- Update `AdminSidebar.tsx` to include `communications-hub` (4 sub-items) and `notifications-hub` (4 sub-items).
- Update `MobileNavDrawer.tsx` to match desktop hierarchy for mobile viewports.
- Mount `NotificationBell` in `src/app/admin/layout.tsx` top bar.

### Phase 3: Cohort Filtering & Broadcast Application Service
- Implement `notification_broadcasts` schema and repository in `src/modules/notifications/infrastructure/notification-broadcast.repo.ts`.
- Implement `BroadcastService` in `src/modules/notifications/application/broadcast.service.ts` with characteristic filtering, audience estimation, batch MariaDB insert, and async Redis SSE fan-out.
- Implement server actions in `src/actions/notifications.ts`.

### Phase 4: UI Views Construction
- Build `NotificationBroadcastView.tsx` with dynamic characteristic filtering (tier, practitioner, gender, status, search) and live audience counter.
- Build `NotificationSentLedgerView.tsx` displaying sent broadcasts and real-time read rate percentages.
- Build `NotificationsInboxView.tsx` and `NotificationPreferencesView.tsx`.
- Build `CampaignsLedgerView.tsx` and `CommunicationLogsView.tsx` for the Communications Center.

### Phase 5: Verification & Testing
- Unit test cohort resolution and batch insertion.
- Integration test for end-to-end broadcast dispatch and Redis SSE delivery.
- Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
