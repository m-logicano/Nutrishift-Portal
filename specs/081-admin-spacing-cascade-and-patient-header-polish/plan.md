# Implementation Plan: Admin CSS Cascade Restoration, Card/Form Spacing & Patient Profile Header Polish

**Branch**: `081-admin-spacing-cascade-and-patient-header-polish` | **Date**: 2026-11-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/081-admin-spacing-cascade-and-patient-header-polish/spec.md`

---

## Summary

Fix the root CSS cascade layer inversion in `src/app/globals.css` (`layer(ghost)` previously ranked above Tailwind's `@layer utilities`, causing Ghost Casper's `*{margin:0}` to wipe out every Tailwind margin/spacing utility across the app) and move unlayered `.admin-root h1..h6` resets into `@layer components` so heading sizes (`text-2xl`, `text-lg`) and colors work as authored. Pair this global fix with SSR FOUC prevention in `src/app/ghost-portal.css`, default icon-to-text gaps in `src/components/ui/button.tsx`, and targeted vertical/horizontal spacing refinements across the Patient Profile Hero Header, Contact Strip, InBody Quick Capture form, Dossier section headers, and Patient Profile Workspace.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), React 19.3, Next.js 16.4.6 (App Router + Turbopack), CSS Cascade Layers (Tailwind CSS v4)  
**Primary Dependencies**: `tailwindcss@^4`, `@tailwindcss/turbopack@^4`, `lucide-react`, `class-variance-authority`, `tailwind-merge`, Vitest  
**Storage**: N/A (pure CSS cascade & UI presentation refinement; zero DB/ERPNext changes)  
**Testing**: Vitest (`pnpm test`), ESLint (`pnpm lint`), TypeScript (`pnpm type-check`), Next.js production build (`pnpm build`), plus live browser visual verification  
**Target Platform**: Web (Desktop & mobile browsers, AR RTL and EN LTR)  
**Project Type**: Next.js App Router full-stack web application (`src/app`, `src/components`, `src/views`, `test`)  
**Performance Goals**: Zero runtime JS overhead; zero SSR heading FOUC on admin routes; zero extra network requests  
**Constraints**: Must preserve public Ghost Casper/portal styling (`.gh-*`, `.kg-*`) while restoring Tailwind v4 utility precedence; must pass full verification gate with zero warnings  
**Scale/Scope**: 2 global stylesheets (`globals.css`, `ghost-portal.css`), 1 shared UI primitive (`button.tsx`), 5 patient-profile layout/workspace/card components, and 1 regression test file

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle / Rule | Pre-Design Status | Post-Design Status | Compliance Evidence |
|---|---|---|---|
| **I. Fail Loud (Never Silent Fallbacks)** | PASS | **PASS** | No error handling weakened; CSS cascade bug is fixed at root cause rather than masked with inline `!important` band-aids, and automated regression tests fail loudly if layer order regresses. |
| **II. No Hardcoded Values** | PASS | **PASS** | Zero hardcoded copy strings, URLs, or magic thresholds introduced; all labels remain driven by `src/copy/patient-profile.*.ts` and `src/copy/diagnostics.*.ts`. |
| **III. Plan Before Act** | PASS | **PASS** | Full SpecKit planning bundle (`spec.md`, `research.md`, `data-model.md`, `contracts/admin-css-cascade.contract.ts`, `quickstart.md`, `plan.md`) created before code edits. |
| **IV. Non-Destructive External Integration** | PASS | **PASS** | Zero mutations to ERPNext schemas or vendor dependencies. |
| **V. SOLID Architecture & View-Component Separation** | PASS | **PASS** | Shared button gap lives in `src/components/ui/button.tsx`; hero layout stays in `app/admin/patients/[id]/layout.tsx`; workspace spacing stays in `views/admin/patients/PatientProfileWorkspace.tsx`; presentational widgets stay in `src/components/admin/patients/`. |
| **VI. Strict Type Safety & Boundary Validation** | PASS | **PASS** | Zero `any`; typed CSS cascade contract in `contracts/admin-css-cascade.contract.ts`. |
| **VII. Test-Driven Verification & Quality Gate** | PASS | **PASS** | Regression tests added in `test/admin-typography.test.ts`; full `pnpm lint && pnpm type-check && pnpm test && pnpm build` + visual verification planned. |

No Constitution violations — Complexity Tracking table is not required.

---

## Project Structure

### Documentation (this feature)

```text
specs/081-admin-spacing-cascade-and-patient-header-polish/
├── spec.md                                   # Requirements, user stories & edge cases
├── plan.md                                   # This implementation plan
├── research.md                               # Phase 0 CSS cascade & FOUC research
├── data-model.md                             # Layer priority model & spacing tokens
├── quickstart.md                             # Runnable verification & visual checks
├── contracts/
│   └── admin-css-cascade.contract.ts         # CSS cascade layer invariant contract
└── tasks.md                                  # Phase 2 output (/speckit-tasks — not created by /speckit-plan)
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── globals.css                                              # UPDATE: Declare @layer theme, base, ghost, components, utilities; move .admin-root heading resets into @layer components; remove .mx-auto !important band-aid
│   ├── ghost-portal.css                                         # UPDATE: Scope public body/heading rules to html:not(.is-admin) body:not(.is-admin) to prevent admin SSR FOUC
│   └── admin/patients/[id]/
│       └── layout.tsx                                           # UPDATE: Hero padding, gap-3.5 row spacing, gap-x-3 gap-y-2.5 chip spacing, uniform py-1 pill padding, standalone • dividers, contact strip py-4 + space-y-1
├── components/
│   ├── ui/
│   │   └── button.tsx                                           # UPDATE: Add default gap-2 on base and gap-1.5 on size.sm
│   └── admin/patients/
│       ├── PatientProfileHeaderActions.tsx                      # UPDATE: PatientIdCopyChip py-1 padding, actions gap-2.5, h-9 px-3.5 action buttons
│       ├── PatientInBodyQuickCapture.tsx                        # UPDATE: CardHeader px-6 py-5 space-y-1.5, CardContent p-6 space-y-6, mode buttons gap-2.5, responsive lg:grid-cols-5 gap-x-4 gap-y-5, field space-y-2, submit pt-2
│       └── PatientDossierSectionCard.tsx                        # UPDATE: Add space-y-0.5 between card title and subtitle
└── views/
    └── admin/patients/
        └── PatientProfileWorkspace.tsx                          # UPDATE: Workspace space-y-6 rhythm and section header pt-1 space-y-1.5

test/
└── admin-typography.test.ts                                     # UPDATE: Add regression assertions for @layer ordering, layered .admin-root heading resets, and html:not(.is-admin) FOUC guard
```

**Structure Decision**: Direct in-place updates to the existing Next.js App Router stylesheets, shared shadcn/ui button primitive, patient profile layout/views/components, and existing `test/admin-typography.test.ts` suite — zero new runtime abstractions or duplicate components.

---

## Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Tailwind v4 `@tailwindcss/turbopack` reorders or rejects `@layer` statement before `@import` | Low | High | Verify compiled CSS during `pnpm build` and live browser inspection; `node_modules/tailwindcss/index.css` already starts with `@layer theme, base, components, utilities;`. |
| Restoring Tailwind margins globally shifts spacing on pages that accidentally relied on `margin: 0` | Low | Medium | Spot-check admin patient profile (InBody + Data tabs) and public portal (`/`) in live browser after build. |
| Adding `gap-2` to `Button` changes layout of icon-only buttons | Low | Low | `gap` has zero effect when a button has only 1 child (`size="icon"`). |
