# Tasks: Admin CSS Cascade Restoration, Card/Form Spacing & Patient Profile Header Polish

**Input**: Design documents from `specs/081-admin-spacing-cascade-and-patient-header-polish/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/admin-css-cascade.contract.ts`, `quickstart.md`

---

## Phase 1: TDD Regression Tests (Write & Verify Failure First)

- [X] T001 Add CSS cascade layer order, layered `.admin-root` heading reset, and `html:not(.is-admin)` FOUC guard regression tests in `test/admin-typography.test.ts`

## Phase 2: Global CSS Cascade & FOUC Isolation

- [X] T002 Declare `@layer theme, base, ghost, components, utilities;` before `@import "tailwindcss";`, wrap `.admin-root` heading resets in `@layer components` without `!important` on `color`/`font-size`/`line-height`/`letter-spacing`, and remove redundant `.mx-auto !important` band-aid in `src/app/globals.css`
- [X] T003 Scope public body & heading typography guards in `src/app/ghost-portal.css` to `html:not(.is-admin) body:not(.is-admin)` to prevent admin SSR FOUC

## Phase 3: Shared Button Primitive & Patient Profile Header/Contact Polish

- [X] T004 [P] Add default `gap-2` on `buttonVariants` base and `gap-1.5` on `size.sm` in `src/components/ui/button.tsx`
- [X] T005 [P] Refine Patient Hero padding, `gap-3.5` row separation, `gap-x-3 gap-y-2.5` pill/chip wrapping, uniform `py-1` chip padding, standalone `•` separators, and Contact Strip `py-4` + `space-y-1` in `src/app/admin/patients/[id]/layout.tsx`
- [X] T006 [P] Refine `PatientIdCopyChip` vertical padding (`py-1`) and header quick actions spacing (`gap-2.5`, `h-9 px-3.5`) in `src/components/admin/patients/PatientProfileHeaderActions.tsx` (plus aligned `TierOverrideDialog` trigger height `h-9 px-3.5`)

## Phase 4: Patient Workspace, InBody Quick Capture & Dossier Card Spacing

- [X] T007 [P] Refine `CardHeader`, `CardContent` (`p-6 space-y-6`), mode switcher (`gap-2.5`), responsive 5-col form grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-4 gap-y-5`), field `space-y-2`, and submit row `pt-2` in `src/components/admin/patients/PatientInBodyQuickCapture.tsx`
- [X] T008 [P] Add `space-y-0.5` between dossier accordion card title and subtitle in `src/components/admin/patients/PatientDossierSectionCard.tsx`
- [X] T009 [P] Refine workspace root vertical spacing (`space-y-6`) and InBody section header (`pt-1 space-y-1.5`) in `src/views/admin/patients/PatientProfileWorkspace.tsx`

## Phase 5: Verification Gate & Live Visual Audit

- [X] T010 Run full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and verify compiled CSS `@layer` order (`properties < theme < base < ghost < components < utilities`)
- [ ] T011 Live visual refresh check on `/admin/patients/PAT-2026-00008?section=inbody` and public portal route `/` in authenticated browser session
