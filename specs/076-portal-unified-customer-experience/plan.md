# Implementation Plan: Unified Customer Experience in Main Portal Shell

**Branch**: `076-portal-unified-customer-experience` | **Date**: 2026-11-17 | **Spec**: [specs/076-portal-unified-customer-experience/spec.md](spec.md)

**Input**: Feature specification from `/specs/076-portal-unified-customer-experience/spec.md`

## Summary

Unify the Customer onboarding and dashboard experience inside the primary Nutrishift Portal shell (`UnifiedPortalApp`). Eliminate the standalone, disconnected dark landing page (`CustomerWelcomeHub`) that bypassed the portal layout, Header, Sidebar/Dock, and design system. Provide customer-tailored Hub cards (Free Medical File Activation, Free Library SSO, Book Consultation) and non-clinical Profile tab guidance natively styled with the portal's design tokens.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Tailwind CSS, Lucide React, Radix UI Dialog  
**Storage**: ERPNext v15 (MariaDB), NextAuth session JWT  
**Testing**: Vitest, React Testing Library  
**Target Platform**: Web application (Desktop + Mobile responsive, RTL primary, LTR supported)  
**Project Type**: Full-stack Next.js web application  
**Performance Goals**: Instant tab switching without full-page reloads, <100ms UI interaction time  
**Constraints**: Zero hardcoded strings (all copy via `src/copy/` or dictionaries), strict typing (zero `any`), fail loud error governance  
**Scale/Scope**: 3 core portal components (`page.tsx`, `UnifiedPortalApp.tsx`, `CustomerHubSection.tsx`), co-located unit tests  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Principle I (Fail Loud)**: Explicit error handling in dialog actions and portal data resolution; no swallowed exceptions.
- [x] **Principle II (No Hardcoded Values)**: All customer strings, badges, card titles, and button text centralized in `src/copy/` or i18n dictionaries.
- [x] **Principle III (Plan Before Act)**: Specification, research, data model, contracts, and quickstart fully prepared prior to code changes.
- [x] **Principle IV (Non-Destructive External Integration)**: Preserves customer/patient decoupling in ERPNext without modifying core DocTypes.
- [x] **Principle V (SOLID Architecture & View-Component Separation)**: Unifies layout under the single responsible shell (`UnifiedPortalApp`), eliminating competing parallel layout shells.
- [x] **Principle VI (Strict Type Safety & Boundary Validation)**: Zero `as any` casts; all props and intent schemas validated.
- [x] **Principle VII (Test-Driven Verification & Quality Gate)**: Unit tests for customer rendering and portal tab switching; full gate `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## Project Structure

### Documentation (this feature)

```text
specs/076-portal-unified-customer-experience/
├── plan.md              # This file
├── research.md          # Architecture research and decisions
├── data-model.md        # Persona state and card models
├── quickstart.md        # Runnable verification guide
├── contracts/           # Customer portal contracts
│   └── portal-customer.contract.ts
└── tasks.md             # Work tasks breakdown
```

### Source Code

```text
src/
├── app/
│   └── page.tsx                                    # Remove standalone CustomerWelcomeHub early return; route into UnifiedPortalApp with isCustomer props
├── components/
│   └── portal/
│       ├── UnifiedPortalApp.tsx                    # Render customer-specific Hub cards & Profile guidance within the portal shell
│       ├── CustomerHubSection.tsx                  # Native portal-styled Customer Hero and 3 Action Cards
│       └── ApplyAsPatientDialog.tsx                # Existing intake dialog wired to UnifiedPortalApp
└── copy/
    ├── portal-customer.ar.ts                       # Arabic copy for customer portal cards
    └── portal-customer.en.ts                       # English copy for customer portal cards
```

---

## Phase Execution Breakdown

### Phase 0: Outline & Research *(Completed)*
- Documented root cause of the UI divergence in Feature 049/068.
- Analyzed design token alignment between portal classes and bespoke Tailwind markup.
- Formulated tab behaviors for customer vs patient personas.

### Phase 1: Design & Contracts *(Completed)*
- Defined `data-model.md` covering customer state and transitions.
- Created `contracts/portal-customer.contract.ts` for boundary safety.
- Authored `quickstart.md` with manual and automated verification scenarios.

### Phase 2: Implementation & Refactoring *(Next step)*
1. **Copy Centralization**: Create `src/copy/portal-customer.ar.ts` and `src/copy/portal-customer.en.ts` (Principle II).
2. **Customer Hub Component**: Implement `CustomerHubSection.tsx` using portal design tokens (`gh-portal-*`, gold/emerald styling, portal buttons).
3. **Portal App Integration**: Update `UnifiedPortalApp.tsx` to handle `isCustomer` mode:
   - On `hub` tab: render `CustomerHubSection` with `ApplyAsPatientDialog` trigger.
   - On `profile` tab: render medical file activation callout with `ApplyAsPatientDialog` trigger.
4. **Root Routing Update**: Modify `src/app/page.tsx` to remove the standalone `CustomerWelcomeHub` return and pass customer props to `UnifiedPortalApp`.
5. **Clean up & Tests**: Add comprehensive tests verifying customer rendering inside `UnifiedPortalApp` and run the verification gate.
