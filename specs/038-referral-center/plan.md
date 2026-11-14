# Implementation Plan: Referral Center Module (038-referral-center)

**Branch**: `038-referral-center` | **Date**: 2026-11-08 | **Spec**: [spec.md](specs/038-referral-center/spec.md)

## Summary
Implement the Referral Center in Nutrishift-Portal, establishing a domain-driven Modular Monolith module for clinical referrals, nested App Router routes under `/admin/referrals/`, dynamic configuration, localized copy, and seamless integrations with Appointments and Notifications.

---

## Technical Context
- **Language/Version**: TypeScript 5.x, Node.js v24.18
- **Framework**: Next.js 16 (App Router), React 19, Tailwind CSS
- **State & Storage**: Redis 6379 (cached referrals, active queues, fast retrieval), ERPNext Healthcare v15 (clinical integration)
- **Validation**: Zod 4.x schemas
- **Architecture**: Modular Monolith, Clean Architecture (Domain, Application, Infrastructure), SOLID principles, Fail-Loud

---

## Constitution Check
- [x] **I. Fail Loud**: Immediate validation errors via Zod, strict return types `{ success: boolean, data?: T, error?: string }`.
- [x] **II. No Hardcoded Values**: All thresholds in `src/config/referrals.ts`; all strings in `src/copy/referrals.ar.ts` & `.en.ts`.
- [x] **III. Plan Before Act**: Documented spec, data model, plan, and tasks.
- [x] **IV. Non-Destructive External Integration**: Uses standard vendor extension points.
- [x] **V. SOLID Architecture & View Separation**: Route folders (`views/`), reusable components in `src/components/referrals/`.
- [x] **VI. Strict Type Safety**: `strict: true`, zero `any`.
- [x] **VII. Test-Driven Verification**: Quality gate `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## Source Code Structure

```text
src/
├── config/
│   └── referrals.ts
├── copy/
│   ├── referrals.ar.ts
│   └── referrals.en.ts
├── modules/
│   └── referrals/
│       ├── domain/
│       │   ├── referral-enums.ts
│       │   ├── referral.types.ts
│       │   ├── sla-evaluator.ts
│       │   └── referral.repository.ts
│       ├── application/
│       │   ├── dispatch-referral.action.ts
│       │   ├── get-outbound-referrals.action.ts
│       │   ├── accept-referral.action.ts
│       │   ├── reject-referral.action.ts
│       │   ├── close-referral-loop.action.ts
│       │   ├── manage-facilities.action.ts
│       │   └── get-referral-metrics.action.ts
│       └── infrastructure/
│           ├── referral-cache.repo.ts
│           ├── erpnext-referral.adapter.ts
│           └── referral-event-dispatcher.ts
├── components/
│   └── referrals/
│       ├── ReferralScopeBadge.tsx
│       ├── ReferralStatusBadge.tsx
│       ├── UrgencyBadge.tsx
│       ├── QuickReferralModal.tsx
│       └── DirectAppointmentBookingDialog.tsx
└── app/
    └── admin/
        └── referrals/
            ├── layout.tsx
            ├── page.tsx
            ├── outbound/
            ├── inbound/
            ├── directory/
            ├── analytics/
            └── [id]/
```
