# Implementation Plan: Services, Bundled Packages, and Doctor Customizations

**Branch**: `008-services-packages-customization` | **Date**: 2026-11-03 | **Spec**: `specs/008-services-packages-customization/spec.md`  
**Status**: Ready for Implementation  

---

## 1. Executive Summary

Architect and implement a unified, production-grade clinical product catalog system comprising:
1. **Clinical & Auxiliary Services (`/admin/catalog/services`)**: Single clinical offerings with explicit standard rates (EGP/USD), service types (`consultation`, `follow_up`, `inbody_scan`, `auxiliary`), and duration configurations (with full support for 0-minute non-calendar billing items).
2. **Composite Bundled Packages (`/admin/catalog/packages`)**: Multi-session treatment programs composed of discrete quantities of included services, supporting fixed bundle fees or percentage discounts with patient session entitlement tracking.
3. **Doctor Customizations & Preferences (`/admin/catalog/practitioners`)**: Practitioner-level service availability matrix (searchable multi-select), custom fee overrides, and custom duration overrides, replacing legacy raw textareas.
4. **Multi-Service Appointment Booking Engine**: Enables reception and patients to book multiple services per visit, dynamically calculating the reserved slot duration ($\text{Total Duration} = \sum \text{Durations}$), locking in an immutable `MultiServicePriceSnapshot`, and deducting sessions from active package balances when applicable.

---

## 2. Technical Context

**Framework**: Next.js 16 (App Router, Turbopack, Server Actions, PPR, `use cache`)  
**Language**: TypeScript 5.x (`strict: true`, no `any`)  
**Architecture Pattern**: Clean Architecture (Pure Domain -> Application Use Cases -> Ports -> Adapters) within a Next.js Modular Monolith  
**Storage / Backend**: ERPNext v15 REST API (`src/lib/erpnext/client.ts`), Redis Cache (`src/lib/redis/client.ts`), `ClinicDefaults` JSON persistence in ERPNext Note  
**UI Library**: Tailwind CSS 4, shadcn/ui, Lucide React  
**Validation**: Zod 3.x (schemas on client and server)  
**Testing**: Vitest (`pnpm test`)  
**Performance Budget**: Sub-1ms Redis reads; sub-50ms multi-service slot calculation; sub-200ms page render  

---

## 3. Constitution Check

*GATE: Evaluated post-design.*

| Principle / Rule | Compliance Status | Justification / Implementation Note |
|---|---|---|
| **No Silent Fallbacks (Fail Loud)** | ✅ PASS | All duration and pricing calculations throw typed `ServiceConfigurationError` or `CatalogError` on missing or invalid data; zero silent fallbacks. |
| **No Hardcoded Values** | ✅ PASS | All service types, item groups, and route definitions live in `src/config/` and domain constant files. |
| **Nested Routes over Query Tabs** | ✅ PASS | Renders under distinct Next.js App Router sub-routes (`/admin/catalog/services`, `/admin/catalog/packages`, `/admin/catalog/practitioners`), never in-page query tabs. |
| **Components vs Views Separation** | ✅ PASS | Reusable UI widgets in `components/admin/catalog/`, full ledger views in `components/admin/catalog/views/`, route entries in `app/admin/catalog/.../page.tsx`. |
| **SOLID & Dependency Inversion** | ✅ PASS | Pure calculation functions (`calculateMultiServiceDuration`, `resolveEffectivePackagePrice`) isolated in pure domain modules behind repository interfaces. |
| **Clean Code Standards** | ✅ PASS | Functions ≤ 20 lines; max nesting ≤ 3; strict typing; comprehensive JSDoc comments. |

---

## 4. Layer & Component Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│ Presentation Layer (React Client Views & Modals)                       │
│ src/components/admin/catalog/views/                                    │
│   ├── ServicesLedgerView.tsx       (Services Catalog & 0-min flags)    │
│   ├── PackagesLedgerView.tsx       (Composite Bundles & Quotas)        │
│   └── PractitionerPreferencesView.tsx (Doctor Matrix & Overrides)      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Server Actions
┌───────────────────────────────────▼────────────────────────────────────┐
│ Application / Server Actions Layer                                     │
│ src/actions/catalog.ts                                                 │
│   ├── saveCatalogServiceAction                                         │
│   ├── saveCompositePackageAction                                       │
│   ├── saveDoctorCustomizationAction                                    │
│   └── getMultiServiceSlotsAction                                       │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Domain Logic & Math
┌───────────────────────────────────▼────────────────────────────────────┐
│ Business Domain Layer (Pure TypeScript Logic)                          │
│ src/modules/catalog/domain/                                            │
│   ├── service-types.ts             (Zod Schemas & Entities)            │
│   ├── multi-service-calculator.ts  (Duration Summation & Rates)        │
│   └── package-pricing-engine.ts    (Bundle Discount & Quota Math)      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Gateway Ports & Adapters
┌───────────────────────────────────▼────────────────────────────────────┐
│ Infrastructure Adapters Layer                                          │
│ src/modules/catalog/infrastructure/                                    │
│   ├── redis-catalog.repo.ts        (Fast Cache Access)                 │
│   └── erpnext-catalog.gateway.ts   (ERPNext REST Sync & Item Docs)     │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 5. File Change Inventory

### New Files to Create

1. `src/modules/catalog/domain/catalog.types.ts`:
   - Zod schemas and TypeScript interfaces for `CatalogService`, `CompositePackage`, `CompositePackageItem`, `DoctorCustomization`, `AppointmentServiceLine`, and `MultiServicePriceSnapshot`.
2. `src/modules/catalog/domain/multi-service-calculator.ts`:
   - Pure domain functions: `calculateMultiServiceDuration()`, `calculateMultiServiceAmount()`, and `generateMultiServicePriceSnapshot()`.
3. `src/modules/catalog/domain/package-pricing-engine.ts`:
   - Pure domain functions: `calculateCompositePackagePrice()` and `verifyPackageEntitlement()`.
4. `src/actions/catalog.ts`:
   - Server Actions with Zod validation, audit logging, and cache invalidation.
5. `src/components/admin/catalog/views/ServicesLedgerView.tsx`:
   - Modern data table of clinical services with search, type filter, rate badges, and Add/Edit service modal.
6. `src/components/admin/catalog/views/PackagesLedgerView.tsx`:
   - Composite package ledger with item breakdown badges, validity indicators, and Package Builder drawer.
7. `src/components/admin/catalog/views/PractitionerPreferencesView.tsx`:
   - Doctor preference matrix with practitioner selector, searchable multi-select service tags, and inline rate/duration override inputs.
8. `src/components/admin/catalog/ServiceModal.tsx`:
   - Dialog to create or edit a single service (supporting 0-min auxiliary flag).
9. `src/components/admin/catalog/PackageBuilderModal.tsx`:
   - Interactive composite package builder to dynamically add services, quantities, and discount rates.
10. `src/app/admin/catalog/layout.tsx`:
    - Sub-navigation header linking `/admin/catalog`, `/admin/catalog/services`, `/admin/catalog/packages`, and `/admin/catalog/practitioners`.
11. `src/app/admin/catalog/page.tsx`:
    - Catalog executive hub showing metrics (total services, packages, doctor overrides).
12. `src/app/admin/catalog/services/page.tsx`:
    - Nested route hosting `ServicesLedgerView`.
13. `src/app/admin/catalog/packages/page.tsx`:
    - Nested route hosting `PackagesLedgerView`.
14. `src/app/admin/catalog/practitioners/page.tsx`:
    - Nested route hosting `PractitionerPreferencesView`.
15. `test/modules/catalog/multi-service-calculator.test.ts`:
    - Comprehensive unit tests covering dynamic duration summation (including 0-min items), doctor rate overrides, and package bundle pricing.

### Files to Modify

1. `src/modules/admin/clinic-settings.ts`:
   - Expand `ClinicDefaultsSchema` to include structured `compositePackages` record and `practitionerCustomizations`.
2. `src/modules/appointments/domain/duration-resolver.ts`:
   - Enhance duration resolver to support multi-service array summation and 0-minute auxiliary items.
3. `src/modules/appointments/domain/appointment.types.ts`:
   - Refactor `BookingRequest` to require `services: BookingServiceLine[]` directly (Rule 4 compliant: unified multi-service structure, eliminating deprecated shims).
4. `src/components/admin/layout/AdminSidebar.tsx`:
   - Add "كتالوج الخدمات والباقات" (Catalog & Packages) to the admin sidebar under Clinical / Settings navigation.
5. `src/components/admin/PatientQuickCardModal.tsx`:
   - Embed `IssuePackageModal` trigger to allow front-desk staff to sell/issue composite packages directly to patients.

---

## 6. Implementation Phases

### Phase 1: Setup — Scaffolding & Shared Configuration
- Scaffold directories under `src/modules/catalog/` and `src/app/admin/catalog/`.
- Add typed `CatalogError`, `PackageEntitlementError`, and cache tags in `src/config/cache-tags.ts`.

### Phase 2: Foundational — Domain Types, Calculator Engine, ClinicDefaults Schema
- Implement `catalog.types.ts` with strict Zod validation.
- Implement `multi-service-calculator.ts` and `package-pricing-engine.ts`.
- Expand `ClinicDefaultsSchema` for composite packages and practitioner customizations.
- Write unit tests in `multi-service-calculator.test.ts` (duration summation, 0-min auxiliary, overrides, package quotas).

### Phase 3: User Scenarios 1 & 2 — Catalog Admin Routes (Services, Packages, Doctor Matrix)
- Implement `redis-catalog.repo.ts` and `erpnext-catalog.gateway.ts` (syncing both Services and Package Items).
- Create Server Actions in `src/actions/catalog.ts`.
- Build nested routes and views: `/admin/catalog/services`, `/admin/catalog/packages`, `/admin/catalog/practitioners`.
- Update `AdminSidebar.tsx` navigation.

### Phase 4: User Scenario 3 — Multi-Service Booking Engine
- Refactor `BookingRequest` and `bookAppointmentAction` in place (Rule 4 compliant: no parallel deprecated shims).
- Update `duration-resolver.ts` and `ReceptionSlotGrid.tsx` for dynamic slot duration expansion.
- Upgrade `QuickBookingForm.tsx` to handle primary + auxiliary services.

### Phase 5: User Scenario 4 — Package Issuance & Session Redemption
- Implement `IssuePackageModal.tsx` in `PatientQuickCardModal.tsx` for front-desk package sales.
- Implement entitlement deduction in `bookAppointmentAction` with 0 EGP copay and quota decrementing.
- Add active package badge and redemption toggle to `QuickBookingForm.tsx`.

### Phase 6: Polish & Verification Gate
- Remove replaced settings panels (`PractitionerServicesPanel.tsx`, `PractitionerPricingPanel.tsx`).
- Run complete verification gate:
  ```bash
  pnpm lint && pnpm type-check && pnpm test && pnpm build
  ```
