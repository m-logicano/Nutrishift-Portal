# Implementation Plan: 070-portal-booking-page

**Branch**: `070-portal-booking-page` | **Date**: 2026-11-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/070-portal-booking-page/spec.md`

---

## Summary

Transform `http://localhost:3001/book` from an isolated, orphan form with harsh slate-gradient styling into a premier, fully integrated NutriShift Portal page. The page will adopt the canonical NutriShift Portal layout (`Header`, `Footer`, `home-template gh-viewport`), brand styling (warm sand `#F9F8F6`, forest green `#1C3B2B`, warm gold `#C59B48`), session awareness (pre-filling data for authenticated members), and deep-link query parameter parsing (`?doctor=...&service=...&date=...`), while strictly adhering to View-Component separation (Rule 2 / Constitution Principle V).

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`)  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Tailwind CSS 4, Radix UI / shadcn/ui, Lucide React, Zod  
**Storage**: ERPNext Healthcare v15 (MariaDB), Redis (slot leases)  
**Testing**: Vitest / `@testing-library/react`  
**Target Platform**: Web (Responsive: Mobile 360px+ to Desktop 1920px+, RTL Arabic default with LTR English support)  
**Project Type**: Healthcare Clinical SaaS Portal (Full-stack Next.js web application)  
**Performance Goals**: First Contentful Paint < 1.0s, Time to Interactive < 1.8s, zero FOUC on portal navigation  
**Constraints**: Zero hardcoded strings inline (all in `src/copy/`), fail loud on any upstream error, zero `any` types  
**Scale/Scope**: Core public customer booking acquisition channel  

---

## Constitution Check

*GATE: All principles verified.*

| Constitution Principle | Status | Compliance Verification |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | All validation errors, slot lease collisions, and ERPNext booking failures surface explicit contextual error banners. No silent fallback masking. |
| **II. No Hardcoded Values** | ✅ PASS | All Arabic and English strings centralized in `src/copy/appointments.ts` / `src/copy/booking.ts`. All styling driven by canonical theme tokens. |
| **III. Plan Before Act** | ✅ PASS | Complete design artifacts (`spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `plan.md`) generated and verified before implementation. |
| **IV. Non-Destructive Integration** | ✅ PASS | Utilizes standard existing public actions (`publicBookAppointmentAction`, `getPublicAvailableSlotsAction`) without mutating ERPNext core schemas. |
| **V. SOLID & View Separation** | ✅ PASS | Screen-level state and layout live in `src/app/book/page.tsx` and `src/views/portal/PortalBookingView.tsx`. Reusable presentation components stay in `src/components/`. |
| **VI. Strict Type Safety** | ✅ PASS | Zod schemas for query parameters (`PortalBookingParamsSchema`) and patient intake (`PatientIntakeInputSchema`). Zero `any`. |
| **VII. Quality Verification Gate** | ✅ PASS | Strict gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with zero warnings or errors. |

---

## Project Structure

### Documentation (this feature)

```text
specs/070-portal-booking-page/
├── plan.md              # This implementation plan
├── research.md          # Phase 0 architectural & design decisions
├── data-model.md        # Phase 1 data entities & state machine
├── quickstart.md        # Phase 1 runnable validation scenarios
├── contracts/           # Phase 1 Zod schemas and interface contracts
│   └── portal-booking.contract.ts
└── tasks.md             # Phase 2 implementation tasks (/speckit-tasks)
```

### Source Code Changes

```text
src/
├── app/
│   └── book/
│       └── page.tsx                         # Refactor: Server Component rendering Header, PortalBookingView, Footer in portal shell
├── views/
│   └── portal/
│       ├── PortalBookingView.tsx            # New: Dedicated portal-styled booking view with 4-step wizard
│       └── __tests__/
│           └── PortalBookingView.test.tsx   # New: Unit tests for booking steps, session pre-fill, and error handling
├── components/
│   ├── layout/
│   │   └── Header.tsx                       # Update: Ensure tab navigation from /book gracefully routes back to /#tab-...
│   └── public/
│       └── PublicBookingWizard.tsx          # Deprecate / delegate to PortalBookingView to avoid duplicate maintenance
└── copy/
    └── appointments.ts                      # Update: Add any missing localized copy strings for portal booking steps and banners
```

---

## Complexity Tracking

> No constitutional violations. Design uses standard Next.js App Router patterns with zero additional third-party dependencies.
