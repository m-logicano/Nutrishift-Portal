# Implementation Plan: Clinic Settings Reorganization & Domain-Driven Views

**Branch**: `029-clinic-settings-reorg` | **Date**: 2026-11-06 | **Spec**: [spec.md](./spec.md)

**Input**: User request to reorganize "الإعدادات العامة للعيادة", eliminate monolithic grouping under one tab, group by related views together, and detect missing views.

---

## Summary

The monolithic `/admin/settings/page.tsx` currently aggregates disparate concerns: facility operating hours, queue timing telemetry, TV waiting room notes, catalog item group filtering, doctor commission rules, and raw JSON schema inspection.

This plan executes a comprehensive, domain-driven refactoring:
1. **Deconstructs the settings hub into 8 nested Next.js App Router sub-routes** under `/admin/settings/`:
   - `/general`: Clinic Profile, Branding, Legal identity, Physical address, and Operating hours.
   - `/queue-display`: Queue timing parameters, Adaptive doctor delay telemetry, and Live TV marquee announcements CRUD.
   - `/currencies`: Organization base currency, Active multi-currencies, and FX conversion rates.
   - `/booking-policies`: Appointment intake presets, duration/slot rules, cancellation/rescheduling horizons, and slot hold timeouts.
   - `/privileges`: Dynamic Roles & Privileges matrix (existing).
   - `/staff`: Staff accounts & role assignments (existing).
   - `/holidays`: Official public holidays calendar (existing).
   - `/audit`: Security audit ledger (existing).
   - `/integrations`: Health and connectivity status for ERPNext, Redis, Communications providers, and Payment gateways.
   - `/system`: Diagnostic viewer for ERPNext Note JSON schema and Redis cache management.
2. **Relocates out-of-place panels**:
   - Moves `CatalogConfigPanel` and `PractitionerCommissionPanel` out of general settings into their rightful hubs (`/admin/catalog/*` and `/admin/financial/accruals`), replacing them with clear navigational cards.
3. **Builds the detected missing views**:
   - `ClinicProfileView`: Comprehensive branding, contact numbers, address, and legal info.
   - `QueueSignageSettingsView`: Dedicated TV marquee manager with CRUD, active toggles, categories, and sound preferences.
   - `CurrenciesAndFxRatesView`: Multi-currency and FX rate manager.
   - `BookingPoliciesView`: Online booking cut-offs, auto-confirmation, and slot hold rules.
   - `IntegrationsAndGatewaysView`: Live connection health for ERPNext and Redis.
   - `SystemDiagnosticsView`: Isolated JSON schema viewer and cache flush controls.
4. **Redesigns the navigation hierarchy** in `SettingsNavTabs.tsx` and `AdminSidebar.tsx` into categorized domain groups.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Tailwind CSS, Lucide React, Zod 3.x  
**Storage**: ERPNext Healthcare v15 (MariaDB `tabNote`), Redis 6379 (key: `clinic:defaults`), PostgreSQL (`audit_logs`)  
**Testing**: Vitest, React Testing Library  
**Target Platform**: Web (Admin Portal, RTL-first Arabic & English)  
**Project Type**: Healthcare Clinic SaaS Management System  
**Performance Goals**: Sub-200ms page transition, zero full-page reloads, streaming Server Components  
**Constraints**: Zero hardcoded strings (all in `src/copy/settings.ts` or `src/config/`), non-destructive ERPNext integration, Fail Loud error handling.

---

## Constitution Check

*GATE: Must pass before implementation.*

| Principle | Assessment | Status |
|---|---|---|
| **I. Fail Loud** | All forms validate against strict Zod schemas; server actions return structured errors `{ success: false, error }` with user-facing alerts. | ✅ PASSED |
| **II. No Hardcoded Values** | All labels, help texts, and Arabic copy stored in `src/copy/settings.ts`. Configuration bounds in `src/config/`. | ✅ PASSED |
| **III. Plan Before Act** | Explicit plan, spec, research, data model, contracts, and tasks defined before touching code. | ✅ PASSED |
| **IV. Non-Destructive External Integration** | All settings stored non-destructively in standard ERPNext Note DocType (`nutrishift_clinic_defaults`) and Redis. Core ERPNext schemas untouched. | ✅ PASSED |
| **V. SOLID & View Separation** | Separate views for each domain; reusable UI components decoupled from view logic; nested App Router sub-routes over in-page tabs. | ✅ PASSED |
| **VI. Strict Type Safety** | Full TypeScript strict mode compliance, zero `any`, Zod schemas for runtime boundary validation. | ✅ PASSED |
| **VII. Quality Gate** | Verification suite (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) must pass 100%. | ✅ PASSED |

---

## Project Structure & File Changes

```text
src/
├── app/
│   └── admin/
│       └── settings/
│           ├── layout.tsx                     # Redesigned categorized sub-navigation header
│           ├── page.tsx                       # Server redirect to /admin/settings/general
│           ├── general/
│           │   └── page.tsx                   # [NEW] Clinic Profile & Operating Hours view
│           ├── queue-display/
│           │   └── page.tsx                   # [NEW] Waiting Room, TV Display & Telemetry view
│           ├── currencies/
│           │   └── page.tsx                   # [NEW] Currencies, FX Rates & Financial Policies view
│           ├── booking-policies/
│           │   └── page.tsx                   # [NEW] Booking Horizons & Intake Presets view
│           ├── integrations/
│           │   └── page.tsx                   # [NEW] External Gateways & Service Health view
│           ├── system/
│           │   └── page.tsx                   # [NEW] JSON Note Diagnostic & Cache Flush view
│           ├── privileges/page.tsx            # [EXISTING] Roles & Privileges
│           ├── staff/page.tsx                 # [EXISTING] Staff Directory
│           ├── holidays/page.tsx              # [EXISTING] Official Holidays
│           └── audit/page.tsx                 # [EXISTING] Security Audit Trail
├── components/
│   └── admin/
│       ├── AdminSidebar.tsx                   # [UPDATE] Grouped settings submenu items
│       └── settings/
│           ├── SettingsNavTabs.tsx            # [UPDATE] Categorized pill-based sub-navigation
│           ├── ClinicProfileForm.tsx          # [NEW] Form for clinic branding, contact, address
│           ├── QueueSignageForm.tsx           # [NEW] Form for queue telemetry & TV announcements
│           ├── CurrenciesForm.tsx             # [NEW] Form for multi-currencies & FX rates
│           ├── BookingPoliciesForm.tsx        # [NEW] Form for booking cutoffs & intake presets
│           ├── IntegrationsHealthCard.tsx     # [NEW] Health status card for external services
│           └── SystemDiagnosticsCard.tsx      # [NEW] JSON Note inspector & cache re-sync
├── modules/
│   └── admin/
│       └── clinic-settings.ts                 # [UPDATE] Extended schemas for profile, policies, currencies
├── actions/
│   └── admin.ts                               # [UPDATE] Server actions for domain-specific settings updates
└── copy/
    └── settings.ts                            # [NEW/UPDATE] Bilingual Arabic/English copy dictionary
```

---

## Implementation Phases

### Phase 1: Schemas, Data Models & Server Actions
- Extend `ClinicDefaultsSchema` in `src/modules/admin/clinic-settings.ts` with `ClinicProfileSchema`, `BookingPoliciesSchema`, and `CurrencySettingsSchema`.
- Add dedicated server actions in `src/actions/admin.ts`:
  - `updateClinicProfileAction`
  - `updateBookingPoliciesAction`
  - `updateCurrencySettingsAction`
  - `updateQueueDisplayAction`
  - `resyncClinicConfigAction`
  - `getIntegrationsHealthAction`

### Phase 2: Missing View Components
- Create `src/components/admin/settings/ClinicProfileForm.tsx`
- Create `src/components/admin/settings/QueueSignageForm.tsx` (incorporating announcements CRUD inline)
- Create `src/components/admin/settings/CurrenciesForm.tsx`
- Create `src/components/admin/settings/BookingPoliciesForm.tsx`
- Create `src/components/admin/settings/IntegrationsHealthCard.tsx`
- Create `src/components/admin/settings/SystemDiagnosticsCard.tsx`

### Phase 3: Route Layout & Pages
- Update `src/app/admin/settings/layout.tsx` and `SettingsNavTabs.tsx` with categorized navigation.
- Redirect `/admin/settings/page.tsx` to `/admin/settings/general`.
- Create page files for `/general`, `/queue-display`, `/currencies`, `/booking-policies`, `/integrations`, and `/system`.
- Update `AdminSidebar.tsx` to reflect the new categorized settings navigation.

### Phase 4: Automated Verification
- Write unit tests for new server actions and settings components.
- Run `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
