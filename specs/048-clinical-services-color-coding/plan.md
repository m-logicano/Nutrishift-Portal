# Implementation Plan: 048-Clinical Services Color Coding & Localization

**Branch**: `048-clinical-services-color-coding` | **Date**: 2026-11-11 | **Spec**: [specs/048-clinical-services-color-coding/spec.md](spec.md)

**Input**: Feature specification from `specs/048-clinical-services-color-coding/spec.md`

---

## Summary

This feature resolves raw ERPNext item codes (e.g. `new_visit`, `1st_revisit`, `2nd_revisit`, `prod_...`) into human-friendly, localized Arabic/English clinical names across the Nutrishift Clinic Portal. It formally establishes the 3 canonical clinical nutrition services (`كشف تغذية`, `متابعة تغذية أولى`, `متابعة تغذية ثانية`), and introduces a centralized visual color-coding and badging system (`<ServiceBadge />`) deployed across the Appointment Directory Table, Calendar View, Queue Patient Cards, and Fee Collection modals.

---

## Technical Context

**Language/Version**: TypeScript 5.x / Next.js 16 (App Router) / React 19  
**Primary Dependencies**: Tailwind CSS 4, Lucide React, Zod, Radix UI  
**Storage**: ERPNext v15 (MariaDB) for `Item` and `Patient Appointment`, Redis 6379 for catalog caching  
**Testing**: Vitest (`pnpm test`), ESLint (`pnpm lint`), TypeScript type-check (`pnpm type-check`)  
**Target Platform**: Responsive Web Application (Chrome/Edge/Safari/Firefox), RTL Arabic default + LTR English  
**Constraints**:
- WCAG AA contrast ratio (≥ 4.5:1) for all badge and background combinations in both light and dark mode.
- Non-destructive integration with ERPNext: preserve backward compatibility with existing appointment records storing `billing_item: "new_visit"`.
- Zero hardcoded styling or copy inline: strict adherence to `src/config/` and `src/copy/`.
- Client/Server boundary safety: presentation resolver and UI badges must be client-safe and lightweight.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Principle I: Fail Loud (Never Silent Fallbacks)**: Unmapped service codes produce an informative development warning while formatting into readable capitalized title strings for production safety, never silently returning empty strings or masking failures.
- [x] **Principle II: No Hardcoded Values (Centralized Configuration & Copy)**: Visual tokens reside in `src/config/service-presentation.config.ts`; bilingual copy resides in `src/copy/services.ts`.
- [x] **Principle III: Plan Before Act**: Fully specified in `spec.md`, `research.md`, `data-model.md`, `contracts/`, and `quickstart.md`.
- [x] **Principle IV: Non-Destructive External Integration**: Works seamlessly on top of standard ERPNext fields (`billing_item`, `appointment_type`) through adapter-level aliasing without breaking Frappe DocType schemas.
- [x] **Principle V: SOLID Architecture & View-Component Separation**: `<ServiceBadge />` is a pure presentational component placed in `src/components/ui/`; presentation resolver is co-located in the catalog domain layer.
- [x] **Principle VI: Strict Type Safety & Boundary Validation**: Validated via Zod contracts and strict TypeScript types.
- [x] **Principle VII: Test-Driven Verification & Quality Gate**: Includes dedicated unit tests in `test/modules/catalog/service-presentation.test.ts`, verified via `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## Project Structure

### Documentation (this feature)

```text
specs/048-clinical-services-color-coding/
├── spec.md              # Feature specification & user stories
├── plan.md              # Implementation plan (this file)
├── research.md          # Architectural decisions & research findings
├── data-model.md        # Domain schemas, enums, and data flow
├── contracts/           # Interface contracts & schemas
│   └── service-presentation.contract.ts
├── quickstart.md        # End-to-end verification scenarios
└── tasks.md             # Implementation tasks (generated via /speckit-tasks)
```

### Source Code Planned Architecture

```text
src/
├── config/
│   └── service-presentation.config.ts    # Centralized styling tokens, badge colors, dots, icons
├── copy/
│   └── services.ts                       # Bilingual (ar/en) service & package names
├── modules/catalog/
│   ├── domain/
│   │   └── service-presentation.ts       # Domain resolver (resolveServicePresentation)
│   └── service.ts                        # Update CLINICAL_SERVICE_NAMES for 3 canonical services
├── components/ui/
│   └── service-badge.tsx                 # Reusable <ServiceBadge /> presentational component
├── components/admin/
│   ├── AppointmentsDirectory.tsx         # Use <ServiceBadge /> in Service & Fee column
│   ├── AppointmentsCalendarView.tsx      # Use <ServiceBadge /> in Calendar event popover
│   └── queue/
│       ├── QueuePatientCard.tsx          # Use <ServiceBadge /> in standard queue cards
│       ├── QueueRowStripCard.tsx         # Use <ServiceBadge /> in compact queue cards
│       └── QueueSplitTicketCard.tsx      # Use <ServiceBadge /> in split ticket cards
erpnext_hms_seeders/
└── data/
    └── 02_service_items.csv              # Update seed item names to match canonical services
test/
└── modules/catalog/
    └── service-presentation.test.ts      # Unit tests for resolver and color presentation
```

---

## Execution Phases & Milestones

1. **Phase 1: Configuration, Copy & Presentation Domain Resolver**
   - Create `src/config/service-presentation.config.ts` with color tokens and Lucide icon keys.
   - Create `src/copy/services.ts` with Arabic and English dictionaries.
   - Implement `src/modules/catalog/domain/service-presentation.ts` with alias lookup and fallbacks.
   - Update `src/modules/catalog/service.ts` with canonical names for `new_visit`, `1st_revisit`, `2nd_revisit`.
   - Update `erpnext_hms_seeders/data/02_service_items.csv`.

2. **Phase 2: UI Presentation Component `<ServiceBadge />`**
   - Create `src/components/ui/service-badge.tsx` supporting `serviceCode`, `fallbackType`, `locale`, `showDot`, `showIcon`, `size`.
   - Ensure full dark mode and light mode compliance (WCAG AA).

3. **Phase 3: Multi-View Integration**
   - Integrate `<ServiceBadge />` into `AppointmentsDirectory.tsx` table cells.
   - Integrate into `AppointmentsCalendarView.tsx` popovers.
   - Integrate into `QueuePatientCard.tsx`, `QueueRowStripCard.tsx`, and `QueueSplitTicketCard.tsx`.

4. **Phase 4: Automated Testing & Verification**
   - Author comprehensive unit tests in `test/modules/catalog/service-presentation.test.ts`.
   - Run verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
