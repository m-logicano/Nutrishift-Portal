# Implementation Plan: 071 - Full Subscription Lifecycle Management, Marketing-Portal Decoupling, Admin Activation, and Doctor Cockpit Visibility

**Branch**: `071-subscription-lifecycle-management` | **Date**: 2026-11-15 | **Spec**: [specs/071-subscription-lifecycle-management/spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/071-subscription-lifecycle-management/spec.md)

---

## Summary

This feature resolves two critical operational requirements:
1. **Marketing Decoupling & DRY Compliance**: Eliminates duplicate marketing package cards in `Nutrishift-Portal`, delegating full promotional discovery and pricing comparisons to the Single Source of Truth (`Nutrishift-Business-Website`), while maintaining direct operational subscription management in the portal.
2. **Full Subscription Lifecycle Management Engine**: Delivers an end-to-end management pipeline comprising:
   - **Patient Subscription Card & Telemetry**: Active tier badge, real-time days-until-expiry countdown, daily AI token budget, and renewal actions.
   - **Admin Subscriptions Hub (`/admin/subscriptions`)**: Nested route with a **Pending Activations** queue (reviewing InstaPay, Vodafone Cash, and Wire receipts) and an **Active Subscriptions** directory with one-click approval, ERPNext Sales Invoice generation, and tier activation.
   - **Doctor Shift & Cockpit Visibility**: Live subscription telemetry across Queue Patient Cards, Shift Cockpit, and Patient Quick Cards displaying tier badges, expiration warnings ($\le 7$ days), and care SLA indicators.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Tailwind CSS, Lucide React, Zod, Radix UI (Dialog, Dropdown), BullMQ  
**Storage**: ERPNext Healthcare v15 (MariaDB `tabPatient`, `tabSales Invoice`, `tabPayment Entry`), Redis 6379 (manual payment queues, subscription cache, idempotency locks)  
**Testing**: Vitest (`pnpm test`), Testing Library React  
**Target Platform**: Web (Desktop & Mobile Responsive, RTL First)  
**Project Type**: Full-Stack Healthcare Next.js Web Application  
**Performance Goals**: <50ms Redis cached subscription lookups, sub-second admin activation action with background BullMQ notifications  
**Constraints**: Zero hardcoded strings or URLs; all dates in MariaDB formatted as `YYYY-MM-DD HH:mm:ss` anchored to `Africa/Cairo`  
**Scale/Scope**: 5 new/modified server actions, 1 new admin nested route (`/admin/subscriptions`), 4 enhanced telemetry views (Patient Portal, Doctor Cockpit, Quick Card, Queue Card)

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Principle I (Fail Loud)**: All manual payment approvals, rejections, and ERPNext updates throw typed errors upon invalid state or network failures. No silent fallback to `'free'` tier when a database read fails.
- [x] **Principle II (No Hardcoded Values)**: Business website URL configured via `NEXT_PUBLIC_BUSINESS_WEBSITE_URL` in `src/config/subscriptions.ts`; all UI text, status labels, and alerts centralized in `src/copy/subscriptions.ts`.
- [x] **Principle III (Plan Before Act)**: Specification, plan, data models, contracts, and test scenarios defined before implementation.
- [x] **Principle IV (Non-Destructive External Integration)**: ERPNext `Patient` DocType extended only via standard `custom_*` fields (`custom_subscription_tier`, `custom_subscription_start_date`, `custom_subscription_expires_at`).
- [x] **Principle V (SOLID & View-Component Separation)**: Clean separation between presentation components (`SubscriptionStatusBadge.tsx`, `PendingPaymentCard.tsx`) and route screens (`/admin/subscriptions/page.tsx`).
- [x] **Principle VI (Strict Type Safety & Boundary Validation)**: All action payloads and API requests validated via Zod schemas. Zero `any`.
- [x] **Principle VII (Test-Driven Verification)**: Dedicated unit and integration tests covering proration, expiration math, manual payment activation, and doctor telemetry rendering.

---

## Project Structure

### Documentation (this feature)

```text
specs/071-subscription-lifecycle-management/
├── spec.md              # Feature specification
├── plan.md              # Implementation plan
├── research.md          # Technical research & decisions
├── data-model.md        # Entities, state machine, and schemas
├── contracts/           # API and Server Action schemas
│   ├── subscription-admin.contract.ts
│   └── subscription-telemetry.contract.ts
├── quickstart.md        # Verification and testing scenarios
└── tasks.md             # Phase 2 task checklist (generated via /speckit-tasks)
```

### Source Code Architecture

```text
src/
├── config/
│   └── subscriptions.ts                     # Business website URLs, SLA thresholds, grace periods
├── copy/
│   ├── subscriptions.ar.ts                  # Arabic copy, badge labels, activation templates
│   └── subscriptions.en.ts                  # English copy
├── modules/
│   └── subscriptions/
│       ├── domain/
│       │   ├── subscription-telemetry.ts    # Expiration math, days remaining, status resolver
│       │   └── subscription.types.ts        # Enriched domain types & Zod schemas
│       ├── application/
│       │   ├── activate-subscription.service.ts # Approves request, writes ERPNext invoice & tier
│       │   ├── reject-subscription.service.ts   # Rejects manual payment request with reason
│       │   └── get-subscription-overview.service.ts # Aggregates active, expiring, & pending stats
│       └── infrastructure/
│           ├── redis-subscription.repo.ts   # High-speed telemetry cache & manual payment queue
│           └── erpnext-subscription.gateway.ts # ERPNext Patient, Sales Invoice & Payment Entry sync
├── actions/
│   └── subscriptions.ts                     # Server actions for Portal & Admin
├── app/
│   └── admin/
│       └── subscriptions/                   # Nested route for Admin Subscriptions Hub
│           ├── layout.tsx                   # Admin Subscriptions Layout
│           ├── page.tsx                     # Redirects to /admin/subscriptions/active or /pending
│           ├── pending/page.tsx             # Pending manual payments review queue
│           └── active/page.tsx              # Active subscribers directory with expiration telemetry
├── components/
│   ├── subscriptions/
│   │   ├── SubscriptionStatusBadge.tsx      # Unified color-coded status badge with warning pulse
│   │   ├── SubscriptionCountdownPill.tsx    # "باقي 12 يوم" with urgent styling if <= 7 days
│   │   └── MarketingRedirectBanner.tsx      # Branded CTA linking to Nutrishift-Business-Website
│   ├── portal/
│   │   └── PatientSubscriptionCard.tsx      # Subscriber telemetry card on Portal home
│   └── admin/
│       ├── subscriptions/
│       │   ├── PendingPaymentsQueueView.tsx # Review queue with receipt viewer & approval modal
│       │   ├── ActiveSubscriptionsLedgerView.tsx # Table with status, expiry filters, & search
│       │   └── ActivateSubscriptionModal.tsx# Modal confirming duration, invoice, & tier
│       └── care/
│           └── CareSessionCard.tsx          # Updated with subscription telemetry badge
```
