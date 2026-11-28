# Implementation Plan: Portal Self-Service Profile Management

**Branch**: `096-portal-profile-management` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/096-portal-profile-management/spec.md`

---

## Summary

Deliver a complete, secure, bilingual (AR/EN) self-service profile management experience for both Customer-only users and active Patients inside the Nutrishift Portal (`#tab-profile` + sidebar `⚙️` trigger). Server-hydrate a unified `PortalProfileSnapshot` (`User` + `Customer` + optional `Patient` + primary `Address`) in `src/app/page.tsx`, display it in a reusable `PortalAccountCard`, and provide two Nutrishift light-clinical modals — `ProfileEditModal` (using `react-hook-form`, Zod, and canonical `PhoneNumberField`, `LocationCascadeFields`, `DateInput`, and `GenderSelectorField`) and `ChangePasswordModal` — backed by session-scoped Server Actions (`updatePortalProfileAction`, `changePortalPasswordAction`) with per-target sync reporting, idempotent `Address` upsert, rate limiting, and NextAuth JWT name sync.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16.4.6 (App Router), React 19  
**Primary Dependencies**: `react-hook-form`, `@hookform/resolvers/zod`, `zod`, `next-auth`, `lucide-react`, Radix UI Dialog, `react-phone-input-2`  
**Storage**: ERPNext v15 REST API (`User`, `Customer`, `Patient`, `Address`), Redis (`checkRateLimit`), Ghost Admin API (best-effort name sync)  
**Testing**: Vitest + React Testing Library + ESLint + `tsc --noEmit` + `next build`  
**Target Platform**: Web application (Desktop & Mobile responsive, AR RTL primary, EN LTR supported)  
**Project Type**: Full-stack Next.js web application  
**Performance Goals**: Profile summary renders immediately on SSR without client `useEffect` fetch waterfalls; profile save completes in a single action round-trip with targeted `revalidateTag` invalidation  
**Constraints**: Zero `any`, zero hardcoded strings/magic thresholds, zero silent `catch` fallbacks, immutable `email` / `patientId` / `customerId`, zero unintended `Patient` creation for Customer-only users, light clinical portal design tokens only (`#1C3B2B`, `#C59B48`, `#FFFFFF`, `#F9F8F6`)  
**Scale/Scope**: ~16–18 files created/updated across `src/config/`, `src/copy/`, `src/modules/patients/`, `src/lib/`, `src/actions/`, `src/components/portal/`, `src/app/`, and `src/auth.config.ts`

---

## Constitution Check

*GATE: Evaluated before Phase 0 research & re-evaluated post Phase 1 design.*

| Principle / Rule | Compliance Status | How Satisfied |
|---|---|---|
| **I. Fail Loud** | PASS | Mandatory ERPNext targets (`Customer`, `Patient`, `User`, `Address`) surface structured errors + `syncReport`; invalid sessions/inputs reject loudly with `formatZodError` / `extractZodFieldErrors`. Only optional non-ERPNext Ghost mirror is logged non-blocking. |
| **II. No Hardcoded Values** | PASS | Rate-limit constants, blood-group & marital-status tuples live in `src/config/portal-profile.ts`; all AR/EN labels, placeholders, and error messages live in `src/copy/portal-profile.ar.ts` & `src/copy/portal-profile.en.ts`. |
| **III. Plan Before Act** | PASS | Full SpecKit suite (`spec.md`, `research.md`, `plan.md`, `data-model.md`, `contracts/`, `quickstart.md`) created prior to implementation; awaiting user review/approval before coding. |
| **IV. Non-Destructive Integration** | PASS | Maps cleanly to standard ERPNext `User`, `Customer`, `Patient`, and `Address` DocTypes without altering core vendor schemas or adding unnecessary custom fields. |
| **V. SOLID & View-Component Separation** | PASS | Business hydration/sync lives in `src/modules/patients/application/` + infrastructure gateways (`ERPNextPatientGateway`, `ERPNextCustomerGateway`, `ERPNextAddressGateway`, `ERPNextUserGateway`). Reusable widgets (`PortalAccountCard`, `ProfileEditModal`, `ChangePasswordModal`) live in `src/components/portal/` without `*Tab.tsx` naming. |
| **VI. Strict Type Safety & Boundaries** | PASS | Zero `any`; Zod schemas validate all ERPNext responses (`AddressDocSchema`, `FrappeUserDocSchema`, `CustomerDocSchema`, `PatientDocSchema`) and Server Action inputs at boundaries. |
| **VII. Test-Driven Verification** | PASS | Co-located unit & component tests for hydration service, profile/password Server Actions, and both modals; full gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` required before completion. |
| **Rule 12 & 13 (Canonical Form Fields & Light Portal Tokens)** | PASS | Uses `PhoneNumberField`, `LocationCascadeFields`, `DateInput`, `GenderSelectorField`, `PasswordStrengthMeter`, and Nutrishift light clinical modal tokens (`#1C3B2B`, `#C59B48`, `#FFFFFF`). |
| **Rule 14 (Entity Ownership)** | PASS | `Customer` owns commercial fields, `Patient` owns clinical demographics (only when `patientId` exists), `Address` owns residency, `User` owns auth. |
| **Rule 15 (Server Actions vs GET)** | PASS | Initial `PortalProfileSnapshot` is fetched via pure server service in `src/app/page.tsx` (RSC); mutations exclusively use Server Actions (`'use server'`). Zero Server Actions called from `useEffect`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/096-portal-profile-management/
├── spec.md                                           # Feature requirements & user stories
├── plan.md                                           # This file (/speckit-plan output)
├── research.md                                       # Architecture decisions & constraints
├── data-model.md                                     # Entities, Zod projection & sync matrix
├── quickstart.md                                     # Automated & manual verification scenarios
├── contracts/
│   └── profile-management.contract.ts                # Authoritative boundary types & config contract
└── tasks.md                                          # Phase 2 output (/speckit-tasks — not created yet)
```

### Source Code (planned targets)

```text
src/
├── config/
│   └── portal-profile.ts                             # Blood groups, marital statuses, rate-limit constants
├── copy/
│   ├── portal-profile.ar.ts                          # Arabic RTL copy for card, edit modal, password modal, errors
│   ├── portal-profile.en.ts                          # English LTR copy parity
│   └── portal-profile.ts                             # Locale selector & exports
├── auth.config.ts                                    # Support trigger === 'update' for session.user.name refresh
├── app/
│   └── page.tsx                                      # Hydrate PortalProfileSnapshot for both Customer & Patient & pass to UnifiedPortalApp
├── actions/
│   └── portal-profile.ts                             # Server Actions: updatePortalProfileAction, changePortalPasswordAction
├── modules/patients/
│   ├── domain/
│   │   ├── portal-profile.types.ts                   # Snapshot schema, createUpdatePortalProfileSchema, ChangePasswordSchema
│   │   └── __tests__/portal-profile.types.test.ts    # Schema & validation edge-case tests
│   ├── infrastructure/
│   │   ├── erpnext-user.gateway.ts                   # Frappe User read/update name, verify password, update password
│   │   ├── erpnext-customer.gateway.ts               # Add getCustomerById & updateCustomerProfile
│   │   ├── erpnext-patient.gateway.ts                # Add updatePatientDemographics
│   │   └── erpnext-address.gateway.ts                # Add findPrimaryAddressForEntity & upsertPrimaryAddress
│   └── application/
│       ├── portal-profile.service.ts                 # Pure server read hydration + multi-target update orchestrator
│       └── __tests__/
│           ├── portal-profile.service.test.ts        # Hydration & per-target sync tests
│           └── portal-profile.actions.test.ts        # Auth isolation, rate-limit & Zod boundary tests
└── components/portal/
    ├── PortalAccountCard.tsx                         # Unified Customer/Patient profile summary card + action triggers
    ├── ProfileEditModal.tsx                          # Light clinical RHF + Zod edit modal with canonical shared controls
    ├── ChangePasswordModal.tsx                       # Light clinical RHF + Zod password change modal
    ├── UnifiedPortalApp.tsx                          # Wire PortalAccountCard, ProfileEditModal, ChangePasswordModal & session update
    └── __tests__/
        ├── ProfileEditModal.test.tsx                 # Form validation, AR/EN copy & canonical control tests
        └── ChangePasswordModal.test.tsx              # Password validation & error handling tests
```

---

## Phased Execution Plan

### Phase A — Domain Contracts, Config & Copy
1. Add `src/config/portal-profile.ts` (blood group options, marital status options, rate-limit thresholds).
2. Add `src/copy/portal-profile.ar.ts`, `src/copy/portal-profile.en.ts`, and `src/copy/portal-profile.ts`.
3. Add `src/modules/patients/domain/portal-profile.types.ts` (localized Zod schema factories reusing `validatePhoneNumber`, `isValidPastBirthDate`, and `AUTH_CONFIG.password` rules) + unit tests.

### Phase B — Infrastructure Gateways & Pure Application Service
1. Extend `ERPNextCustomerGateway` (`getCustomerById`, `updateCustomerProfile`), `ERPNextPatientGateway` (`updatePatientDemographics`), and `ERPNextAddressGateway` (`findPrimaryAddressForEntity`, `upsertPrimaryAddress` — fail-loud on explicit upsert).
2. Create `ERPNextUserGateway` (`updateUserDisplayName`, `verifyCurrentPassword`, `updateUserPassword`) and optional Ghost member name helper.
3. Implement `src/modules/patients/application/portal-profile.service.ts` (`getPortalProfileSnapshot` pure query + `updatePortalProfile` multi-target orchestrator with explicit `ProfileTargetSyncReport`) + unit tests.

### Phase C — Server Actions & Session Sync
1. Implement `src/actions/portal-profile.ts` (`updatePortalProfileAction`, `changePortalPasswordAction`) strictly deriving identity from `auth()` session, applying `checkRateLimit`, invalidating `revalidateTag` / `revalidatePath('/')`, and returning `formatZodError` + `extractZodFieldErrors` + unit tests.
2. Update `src/auth.config.ts` `jwt` callback to handle `trigger === 'update'` (`token.name`) safely.
3. Update `src/app/page.tsx` (`HomePage`) to hydrate `PortalProfileSnapshot` via `getPortalProfileSnapshot` for both Patient and Customer-only sessions and pass it to `UnifiedPortalApp`.

### Phase D — Portal UI Components & Integration
1. Build `PortalAccountCard.tsx`, `ProfileEditModal.tsx`, and `ChangePasswordModal.tsx` in `src/components/portal/` following Nutrishift light clinical tokens and canonical form controls (`PhoneNumberField`, `LocationCascadeFields`, `DateInput`, `GenderSelectorField`, `PasswordStrengthMeter`).
2. Integrate into `UnifiedPortalApp.tsx` `#tab-profile` for both Customer and Patient views, guard Demo Mode (`!sessionUser`), and connect `useSession().update({ name })` + `router.refresh()` on save.
3. Add React Testing Library tests for both modals and verify `UnifiedPortalApp` profile rendering for Customer & Patient personas.

---

## Complexity Tracking

No Constitution or Architectural Rules violations require exception. All work reuses existing gateways, canonical form controls, and the unified portal shell.
