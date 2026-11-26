# Feature Specification: 071 - Full Subscription Lifecycle Management, Marketing-Portal Decoupling, Admin Activation, and Doctor Cockpit Visibility

**Feature Branch**: `071-subscription-lifecycle-management`  
**Feature Number**: `071`  
**Created**: 2026-11-15  
**Status**: Ready for Implementation  
**Input**: Decouple package marketing from Nutrishift-Portal to preserve DRY with Nutrishift-Business-Website; architect full subscription lifecycle management in Portal including creation/request, admin review and activation queue, and doctor cockpit visibility of active, expiring, and historical subscriptions.

---

## 1. Context & Architectural Rationale

Nutrishift's digital care offerings operate across two web surfaces:
1. **Nutrishift-Business-Website (Public Marketing & Package Catalog SSOT)**:
   - Houses the public landing pages, detailed plan descriptions, promotional matrices, comparison tables, testimonials, and marketing assets.
   - **Problem**: Previously, marketing package cards were being re-implemented inside `Nutrishift-Portal`, causing duplicate maintenance, divergent pricing, and violating DRY principles.
   - **Solution**: The Portal must link externally to `Nutrishift-Business-Website` for prospective package discovery and marketing comparison, while maintaining a clean, operational subscription management interface for authenticated members.
2. **Nutrishift-Portal (Operational Clinic & Patient Portal)**:
   - Responsible for subscription operations: displaying active membership telemetry (tier, days until expiration, daily AI tokens, consult limits), handling renewals and upgrades, receiving manual payment receipts (InstaPay / Vodafone Cash / Wire), enabling Admin review and instant activation, and giving Doctors real-time visibility into subscriber status and expiration warnings across queue cards and clinical cockpits.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Marketing Decoupling & DRY Single Source of Truth (Priority: P1)

As an authenticated patient browsing the portal or a prospective client looking for detailed plan features, I want the portal to direct me to the official NutriShift Business Website for full marketing descriptions and comparisons, while keeping in-portal subscription management focused on my active account, renewals, and payments.

- **Why this priority**: Eliminates redundant UI code and restores `Nutrishift-Business-Website` as the Single Source of Truth for marketing copy and pricing tables.
- **Independent Test**: Navigate to the Packages/Subscription section of the portal. Verify that a prominent CTA button directs the user to `Nutrishift-Business-Website` (`https://nutri-shift.com/packages`) with appropriate UTM / return parameters, and no duplicate static marketing cards are rendered.

#### Acceptance Scenarios:
1. **Given** an authenticated patient on the portal home or subscription view, **When** they want to learn about available plans, **Then** a clean CTA button ("استكشف باقاتنا بالتفصيل على الموقع الرسمي") opens `NEXT_PUBLIC_BUSINESS_WEBSITE_URL/packages` in a new tab.
2. **Given** an existing subscriber, **When** they view the subscription section, **Then** they see their active plan management dashboard (not generic marketing sales pitches).

---

### User Story 2 - Patient Portal Subscription Dashboard & Telemetry (Priority: P1)

As an active patient subscriber, I want to see my current subscription tier, activation date, expiration date, days remaining, daily AI token usage, and remaining consultations, so that I always know the status of my care plan.

- **Why this priority**: Essential customer experience; subscribers need instant clarity on what services are active, when their plan renews, and their remaining benefits.
- **Independent Test**: Log in as a patient with an active `vip` subscription. Verify the portal displays: Tier name ("باقة الرعاية الشاملة VIP"), status ("نشط"), expiry date, countdown pill ("باقي 18 يوم"), daily AI token progress bar, and SLA response indicator ("دعم طبي خلال 24 ساعة").

#### Acceptance Scenarios:
1. **Given** a patient with an active subscription expiring in 20 days, **When** they view their portal dashboard, **Then** status shows "نشطة", expiry date is displayed formatted in Arabic/English, and remaining days are calculated accurately based on clinic timezone (`Africa/Cairo`).
2. **Given** a patient whose subscription expires in $\le 7$ days, **When** they open the portal, **Then** an alert badge highlights "ينتهي اشتراكك قريباً (خلال X أيام)" with a one-click "تجديد الاشتراك" button.
3. **Given** a patient without an active subscription (`free`), **Then** status shows "حساب مجاني" with a clear CTA to view packages on the Business Website or submit an activation request.

---

### User Story 3 - Admin Subscription Hub & Manual Payment Review/Activation (Priority: P1)

As a clinic administrator or finance manager, I want a dedicated Subscriptions Hub in the Admin Panel (`/admin/subscriptions`) where I can review pending manual payment submissions (InstaPay, Vodafone Cash, Bank Transfer), inspect receipts, and click "Approve & Activate" to instantly grant the subscription in ERPNext and notify the patient.

- **Why this priority**: 70%+ of Egyptian subscriptions are paid via InstaPay or mobile wallets; operations cannot function smoothly without an integrated review and activation workflow.
- **Independent Test**: Submit a manual payment via `ManualPaymentModal`. In `/admin/subscriptions`, verify the request appears in the "Pending Review" queue. Click "Approve & Activate", select duration (1, 3, 6, 12 months). Verify that:
  1. Patient's ERPNext `custom_subscription_tier` and `custom_subscription_expires_at` are updated.
  2. A submitted `Sales Invoice` and `Payment Entry` are created in ERPNext under cost center `Global Digital Platform - NS` crediting `4170`.
  3. A WhatsApp/Email confirmation is dispatched to the patient via BullMQ.
  4. The request moves to "Approved" and Redis state updates immediately.

#### Acceptance Scenarios:
1. **Given** a pending manual payment in `/admin/subscriptions`, **When** the admin clicks "موافقة وتفعيل", **Then** the system prompts for effective duration, updates ERPNext, sets expiry date ($T_{\text{today}} + \text{duration}$), and logs an audit entry.
2. **Given** an invalid or fraudulent payment proof, **When** admin clicks "رفض الطلب" and enters a rejection reason, **Then** status updates to `rejected` and an alert is sent to the patient.
3. **Given** an in-clinic walk-in or phone renewal, **When** admin clicks "إصدار اشتراك يدوي", **Then** admin can select any patient, pick a tier and duration, record payment mode, and activate immediately.

---

### User Story 4 - Doctor Shift Cockpit & Queue Card Subscription Visibility (Priority: P1)

As a doctor reviewing patients in the Shift Cockpit, Daily Queue, or Patient Quick Card, I want to clearly see each patient's subscription tier, whether their plan is active, expiring soon, or expired, and their remaining days, so that I can provide care aligned with their subscription level and remind them if renewal is due.

- **Why this priority**: Doctors must know patient subscription tier to honor SLA commitments (VIP/Intensive priority), know if personalized diet updates are covered, and assist with care continuity.
- **Independent Test**: Open `DoctorShiftCockpit` or `PatientQuickCardModal` for a patient with a VIP tier expiring in 4 days. Verify:
  1. An amber/gold badge displays `باقة الرعاية الشاملة VIP`.
  2. A countdown pill displays `ينتهي خلال 4 أيام` with warning color.
  3. Clicking or hovering shows detailed subscription dates and doctor notes.

#### Acceptance Scenarios:
1. **Given** a patient in the Doctor's Queue with an active VIP subscription, **Then** their queue card displays the Gold VIP badge and remaining days.
2. **Given** a patient whose subscription has expired, **Then** their card displays a red "اشتراك منتهي" badge.
3. **Given** a doctor viewing `PatientQuickCardModal`, **When** navigating to the "الاشتراك والرعاية" section, **Then** full subscription history, current tier, start date, expiration date, and included consultation balance are visible.

---

### User Story 5 - Automated Subscription Telemetry & Expiry State Machine (Priority: P2)

As a system orchestrator, I want automated state transitions that evaluate subscription health and transition status from `active` $\to$ `expiring_soon` (at $\le 7$ days) $\to$ `expired` (at $T_{\text{expires}} < T_{\text{now}}$), revoking premium feature access while maintaining historical records.

- **Why this priority**: Guarantees system integrity without requiring manual daily audits.
- **Independent Test**: Run or simulate expiration checker on a subscription with `expires_at` in the past. Verify state machine transitions status to `expired`, updates ERPNext, and updates cached entitlements.

#### Acceptance Scenarios:
1. **Given** an active subscription where `expires_at <= today + 7 days`, **Then** telemetry flags `isExpiringSoon = true` and `status = 'expiring_soon'`.
2. **Given** an active subscription where `expires_at < today`, **Then** `computeEntitlements` automatically falls back to `free` tier capabilities and flags `status = 'expired'`.

---

## 3. Edge Cases & Failure Modes

1. **Mid-Cycle Tier Upgrade or Extension**:
   - If a patient purchases an upgrade or renewal while their current subscription is still active, the system extends `expires_at` from the existing expiration date ($T_{\text{existing\_expiry}} + \text{new\_duration}$) rather than resetting it from today.
2. **ERPNext Sync Outage during Activation**:
   - If ERPNext API is temporarily unreachable during admin activation, the action fails loud with a clear alert, leaving the request in `pending_review` without corrupted partial state.
3. **Multiple Manual Requests for Same Patient**:
   - The admin UI aggregates and displays all pending requests for a patient, preventing duplicate activations for the same payment reference.
4. **Timezone Discrepancies**:
   - Expiration dates must always be anchored to clinic local timezone (`Africa/Cairo`) at `23:59:59` of the expiration date, preventing premature mid-day expiration.

---

## 4. Requirements & Non-Negotiables

### Functional Requirements

- **FR-001**: System MUST decouple the marketing package presentation from the portal by replacing inline package marketing cards with a branded banner and CTA linking to `NEXT_PUBLIC_BUSINESS_WEBSITE_URL/packages`.
- **FR-002**: System MUST render a dedicated **Patient Subscription Card** in the portal for authenticated users showing tier badge, status, start date, expiration date, days remaining, and benefit limits.
- **FR-003**: System MUST create a new Admin screen at `/admin/subscriptions` with sub-views:
  - `Pending Activations`: Queue of manual payments awaiting review.
  - `Active Subscriptions`: Searchable ledger of all subscribers with expiration telemetry.
  - `Manual Grant`: Dialog to issue or adjust subscriptions administratively.
- **FR-004**: System MUST implement `activateSubscriptionAction` which atomically:
  1. Updates ERPNext `Patient.custom_subscription_tier` and `Patient.custom_subscription_expires_at`.
  2. Generates an ERPNext `Sales Invoice` and `Payment Entry` credited to `4170` under `Global Digital Platform - NS`.
  3. Updates Redis manual payment record status to `approved`.
  4. Dispatches a WhatsApp / Email notification to the patient.
  5. Invalidates cache tags (`patient-${patientId}`, `subscriptions`).
- **FR-005**: System MUST display subscription badges and expiration telemetry in:
  - `PatientQuickCardModal` (`src/components/admin/PatientQuickCardModal.tsx`)
  - `CareSessionCard` / Doctor Shift Cockpit (`src/components/admin/care/CareSessionCard.tsx`)
  - Patient Directory Table (`src/components/admin/PatientDirectoryTable.tsx`)
- **FR-006**: Status color coding MUST be uniform across all views:
  - Active (> 7 days): Emerald Green (`#059669`) / VIP Gold (`#C59B48`)
  - Expiring Soon ($\le$ 7 days): Amber / Orange (`#D97706`) with warning indicator
  - Expired: Rose Red (`#E11D48`)
  - Pending Review: Sky Blue (`#0284C7`)
  - Free / No Subscription: Slate Gray (`#64748B`)
- **FR-007**: Expiration math MUST be computed deterministically using clinic local date math (`Africa/Cairo`).

---

## 5. Success Criteria

- **SC-001**: Zero duplicate marketing package pricing or descriptions hardcoded in `Nutrishift-Portal`.
- **SC-002**: Admins can approve and activate a manual subscription payment in $\le 2$ clicks, with automatic ERPNext invoice, ledger, and patient tier synchronization.
- **SC-003**: 100% of patient cards viewed by doctors display active subscription tier and accurate expiration countdown.
- **SC-004**: All automated test suites (`pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`) pass with zero errors.
