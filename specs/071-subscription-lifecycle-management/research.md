# Phase 0 Research & Technical Decisions: Subscription Lifecycle & Decoupling

**Feature**: `071-subscription-lifecycle-management`  
**Date**: 2026-11-15  

---

## Decision 1: Marketing Decoupling & Business Website Hand-off

### Context
`Nutrishift-Business-Website` is the official public marketing showcase for care packages, pricing comparisons, and regional variant matrices. Maintaining duplicate static package cards or a secondary pricing presentation inside `Nutrishift-Portal` creates sync drift, doubles design maintenance, and violates DRY principles.

### Decision
1. In `Nutrishift-Portal`, replace the duplicate marketing package showcase with a clean, branded **Marketing Redirect Banner** (`MarketingRedirectBanner.tsx`) that links externally to:
   `${NEXT_PUBLIC_BUSINESS_WEBSITE_URL}/packages?utm_source=portal&utm_medium=referral&utm_campaign=packages_catalog`
2. For authenticated patients on the portal home, replace the marketing section with an **Active Subscription Dashboard** (`PatientSubscriptionCard.tsx`) displaying:
   - Current Tier & Status Badge
   - Expiration date & Days Remaining countdown
   - Daily AI Nutritionist token utilization bar
   - Included consultation quota balance
   - Direct action buttons: "ترقية الباقة" (opens prorated upgrade drawer) and "تجديد الاشتراك" (opens payment modal).

### Alternatives Considered
- **Iframe embedding**: High visual glitching, poor responsive viewport control, and cookie partition issues across domains.
- **Shared API / CMS sync**: Increases operational complexity for what is fundamentally a marketing landing page versus an authenticated operational portal.

---

## Decision 2: Admin Manual Payment Review & Instant Activation Pipeline

### Context
In Egypt and the MENA region, over 70% of subscription payments occur through local clearing rails: InstaPay (`nutrishift@instapay`), Vodafone Cash, or direct bank transfer. Patients upload transaction reference codes and receipt images. Operations need an effortless queue to verify the bank transaction and activate the subscription in one click.

### Decision
Implement a structured Admin review pipeline in `/admin/subscriptions`:
1. **Pending Queue Storage**:
   - `manual-payment:MPAY-...` Redis keys with 30-day TTL.
   - Global active review index: Redis sorted set `admin:pending-manual-payments` (scored by submission timestamp).
2. **One-Click Activation Transaction (`activateSubscriptionAction`)**:
   - Validates admin authorization via `requireStaff('admin')`.
   - Fetches request from Redis; asserts request is in `pending_review` status.
   - Computes expiration timestamp:
     $$T_{\text{expires}} = \text{addClinicMonths}(\text{durationMonths}, T_{\text{start}})$$
     Anchored to clinic timezone (`Africa/Cairo`) at `23:59:59`. If patient already has an active subscription of the same or higher tier, the new duration is appended to the existing `expires_at` date.
   - Executes ERPNext sync:
     - Updates `Patient.custom_subscription_tier` and `Patient.custom_subscription_expires_at`.
     - Automatically creates and submits an official `Sales Invoice` and linked `Payment Entry` credited to `4170 - Digital SaaS Subscription Revenue - NS` under cost center `Global Digital Platform - NS` and asset account `1230 - InstaPay` or `1240 - Vodafone Cash`.
   - Updates Redis record to `approved` with `approvedBy: staff.email` and `approvedAt: ISO`.
   - Removes request from `admin:pending-manual-payments`.
   - Dispatches an asynchronous WhatsApp and Email confirmation notification via BullMQ.
   - Invalidates cache tags: `patient-${patientId}`, `subscriptions`, `doctype-sales_invoice`.

### Alternatives Considered
- **Direct ERPNext invoice creation by patient**: Exposes billing doctypes directly to unverified uploads, risking falsified sales records in accounting before actual bank settlement.

---

## Decision 3: Deterministic Expiration Telemetry & Doctor Cockpit Visibility

### Context
Doctors need immediate context regarding a patient's subscription level during consultations to honor promised SLAs (e.g., VIP responses within 1 hour, weekly vs. bi-weekly diet revisions). Previous implementations lacked visibility into expiration dates on the doctor shift cockpit and queue cards.

### Decision
1. **Pure Telemetry Calculation**: Rather than running brittle scheduled cron jobs that mutate database flags every midnight, calculate subscription status deterministically from `expires_at`:
   ```typescript
   export function resolveSubscriptionTelemetry(
     tier: PlanTier | 'free',
     expiresAt?: string | null
   ): SubscriptionTelemetry {
     if (!tier || tier === 'free' || !expiresAt) {
       return { status: 'free', tier: 'free', daysRemaining: 0, isExpiringSoon: false };
     }
     const today = getClinicToday(); // 'YYYY-MM-DD'
     const expiryDay = expiresAt.slice(0, 10);
     const daysRemaining = calculateClinicDayDifference(today, expiryDay);

     if (daysRemaining < 0) {
       return { status: 'expired', tier, daysRemaining: 0, isExpiringSoon: false };
     }
     if (daysRemaining <= 7) {
       return { status: 'expiring_soon', tier, daysRemaining, isExpiringSoon: true };
     }
     return { status: 'active', tier, daysRemaining, isExpiringSoon: false };
   }
   ```
2. **Unified Component**: A single `<SubscriptionStatusBadge>` component rendered consistently across:
   - `CareSessionCard` (Doctor Shift Cockpit)
   - `PatientQuickCardModal`
   - `PatientDirectoryTable`
   - `PatientSubscriptionCard` (Patient Portal)
3. **Color & Hierarchy Standardization**:
   - **VIP / Elite**: Gold `#C59B48` badge with star icon.
   - **Intensive**: Purple `#8B5CF6` badge.
   - **Starter**: Emerald / Teal `#059669` badge.
   - **Expiring Soon ($\le 7$ days)**: Amber `#D97706` badge with a pulsing warning dot.
   - **Expired**: Rose `#E11D48` badge with alert icon.

---

## Constitution Compliance Post-Research

All research findings strictly conform to the Nutrishift Constitution:
- **No silent error swallowing** (Principle I).
- **All configuration centralized** in `src/config/subscriptions.ts` (Principle II).
- **Non-destructive ERPNext fields** (`custom_subscription_expires_at`) (Principle IV).
- **App Router nested routes** for `/admin/subscriptions/pending` and `/active` (Principle V).
