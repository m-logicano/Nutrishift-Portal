# Feature Specification: 022-notification-broadcast-hub

**Feature Branch**: `022-notification-broadcast-hub`  
**Created**: 2026-11-05  
**Status**: In-Planning  
**Input**: In-App Notification Center with Targeted Recipient Filtering, Grouping Studio, Sent History Analytics, and Dual Sidebar Navigation Integration for Communication & Notification Centers.

---

## 1. Architectural Vision & Subsystem Scope

This feature completes the visual and operational integration of the **Notification Center** (`/admin/notifications`) and **Communication Center** (`/admin/communications`) within the Nutrishift Clinic Console:

1. **Dual First-Class Sidebar Navigation**:
   - `AdminSidebar.tsx` and `MobileNavDrawer.tsx` expose **مركز الاتصالات** (Communication Center) and **مركز الإشعارات** (Notification Center) as distinct primary categories, each with nested App Router sub-routes.
   - `NotificationBell.tsx` is mounted globally into `src/app/admin/layout.tsx` top header, connecting active staff sessions to real-time Redis-backed Server-Sent Events (SSE).

2. **In-App Notification Broadcast & Characteristic Grouping Studio (`/admin/notifications/broadcast`)**:
   - Allows clinic administrators, nutritionists, and receptionists to compose and dispatch in-app notifications targeted to segmented patient cohorts.
   - **Characteristic Filters**:
     - *Audience Scope*: All Portal Users, Only Patients, Clinic Staff / Doctors.
     - *Subscription Tier & Plan*: Active Paid Care Plans, Free Tier, Specific Service Packages.
     - *Demographics & Profile*: Gender (`sex`), Age Group, Medical / Diet Status.
     - *Practitioner Relationship*: Patients assigned to specific clinical practitioners.
     - *Direct Selection*: Individual patient search and multi-tag picking.
   - **Live Audience Calculation**: Dynamically previews matching recipient count before dispatch.
   - **Rich In-App Payload**: Title, formatted message body, category (`appointment | clinical | billing | system | general`), priority (`low | normal | high | urgent`), and deep action URL.

3. **Sent Broadcasts & Read Analytics Ledger (`/admin/notifications/sent`)**:
   - Tracks all sent broadcast campaigns, recipient volume, real-time read rate percentage (`read_at` telemetry), and individual delivery status.

4. **App Router Route Normalization**:
   - Moves misplaced files from `src/app/(dashboard)/admin/communications/` to standard `src/app/admin/communications/` so they properly inherit `AdminLayout`, `AdminSidebar`, and `requireStaff()` guards.

---

## 2. User Scenarios & Prioritized Journeys

### User Story 1 - Targeted In-App Notification Broadcast Studio (Priority: P1) 🎯 MVP

As a clinic administrator or nutritionist, I want to compose in-app notifications and filter recipients by their characteristics (subscription tier, assigned doctor, gender, active status, or specific individuals), with a live audience count preview, so that our clinic can send targeted clinical alerts, announcements, and reminders directly into patients' portal drawers.

**Why this priority**: Solves the core operational requirement raised by clinic operators: broadcasting targeted notifications without relying solely on external paid SMS/WhatsApp channels.

**Independent Test**:
Open `/admin/notifications/broadcast`, select filter "Tier: Paid", write an alert titled "جلسة المتابعة الأسبوعية", preview target count, and click "إرسال الإشعار". Verify batch records are created in `in_app_notifications` and real-time SSE triggers target users' notification bells.

**Acceptance Scenarios**:
1. **Given** an admin on `/admin/notifications/broadcast`, **When** selecting characteristics (e.g. `tier = 'paid'`, `practitioner = 'dr_sarah'`), **Then** the UI displays the estimated recipient count in real time.
2. **Given** valid notification payload (title, body, category, priority, optional action URL), **When** submitted, **Then** the system writes records in MariaDB using a parameterized batch insert and publishes `NOTIFICATION_RECEIVED` over Redis SSE.
3. **Given** a targeted user is actively logged into the portal, **When** the broadcast fires, **Then** their notification bell badge increments within 300ms and the new item appears at the top of their slide-out drawer.

---

### User Story 2 - Dual Sidebar Navigation & Header Bell Integration (Priority: P1)

As clinic staff or an administrator, I want to access both "مركز الاتصالات" and "مركز الإشعارات" directly from the admin sidebar with clearly organized sub-routes, and see an active notification bell with unread counter in the top bar header, so that I can seamlessly navigate communication tools and observe inbound notifications.

**Why this priority**: Navigation discoverability is essential; users cannot operate features that are not visible in the console.

**Independent Test**:
Log into the clinic admin portal on desktop and mobile. Verify that both "مركز الاتصالات" and "مركز الإشعارات" appear with their sub-items in the sidebar, active route indicators highlight correctly, and the top bar displays the notification bell with live counter.

**Acceptance Scenarios**:
1. **Given** `AdminSidebar.tsx` and `MobileNavDrawer.tsx`, **When** rendered, **Then** both include:
   - **مركز الاتصالات**: `/admin/communications/chat`, `/admin/communications/campaigns`, `/admin/communications/logs`, `/admin/communications/providers`.
   - **مركز الإشعارات**: `/admin/notifications`, `/admin/notifications/broadcast`, `/admin/notifications/sent`, `/admin/notifications/preferences`.
2. **Given** `src/app/admin/layout.tsx`, **When** rendered, **Then** `NotificationBell` is visible in the top header, displays current unread count, and toggles the sliding `NotificationDrawer` on click.

---

### User Story 3 - Sent Notifications & Read Telemetry Ledger (Priority: P2)

As a clinic manager, I want to inspect a ledger of all broadcasted in-app notifications at `/admin/notifications/sent` showing recipient counts, dispatch timestamp, categories, and read engagement rates, so that I can verify that critical clinical notices reached the target audience.

**Why this priority**: Auditability and clinical compliance require tracking when alerts were sent and whether patients viewed them.

**Independent Test**:
Dispatch a test broadcast to 5 patients. Mark 2 as read. Open `/admin/notifications/sent` and verify the ledger displays 5 total recipients and 40% read rate.

**Acceptance Scenarios**:
1. **Given** past broadcast dispatches, **When** viewing `/admin/notifications/sent`, **Then** each broadcast entry shows title, category, priority, sent date, total recipients, and read rate percentage.
2. **Given** an administrator clicks a broadcast row, **When** expanded, **Then** the recipient breakdown shows individual patient names, read timestamps, and delivery state.

---

### User Story 4 - App Router Normalization & Communications Sub-Routes (Priority: P2)

As an administrator navigating to `/admin/communications/*`, I want all communication pages (chat, campaigns, logs, providers) to reside under standard App Router routes with full layout inheritance and staff security guards.

**Why this priority**: Eliminates misplaced route groups and guarantees consistent clinical layout, typography, and authentication across all pages.

**Acceptance Scenarios**:
1. **Given** routes at `src/app/admin/communications/*`, **When** accessed, **Then** they render inside `AdminLayout` with sidebar, top bar, and breadcrumbs.
2. **Given** the legacy path `src/app/(dashboard)/admin/communications/`, **When** refactored, **Then** all files are relocated and the orphaned folder is deleted.

---

## 3. Non-Functional & Security Requirements

1. **Fail Loud**: Zero silent fallbacks. Validation failures in cohort criteria or notification payloads must return explicit error messages.
2. **No Hardcoded Values**: All labels, categories, and priorities must reference `src/config/notifications.ts` and `src/copy/notifications.ar.ts`.
3. **Database Performance**: Batch insert of up to 1,000 in-app notifications must execute in a single multi-row SQL query with MariaDB `DATETIME` compliance (`YYYY-MM-DD HH:mm:ss`).
4. **SSE Scalability**: Redis Pub/Sub broadcast must decouple database transaction commits from browser delivery, preventing request blocking.
