# Implementation Plan: Unified Scalable Locale Architecture (Feature 047)

**Branch**: `047-locale-architecture-refactor` | **Date**: 2026-11-11 | **Spec**: [spec.md](spec.md)

---

## Summary

Refactor the application's locale management architecture to eliminate mixed-language rendering (e.g. Arabic sidebar with English booking content in RTL layout) by establishing a clean, dynamic single source of truth:
1. **Dynamic Direction**: Remove hardcoded `dir="rtl"` from `src/app/admin/layout.tsx` and dynamically derive layout direction from the active locale (`rtl` for Arabic dialects, `ltr` for English).
2. **Admin Shell Localization**: Fully localize `AdminSidebar.tsx`, `AdminTopBarContextPills.tsx`, and `CommandPalette.tsx` using a typed `adminShell` dictionary in `PortalTranslations`.
3. **Interactive Admin Language Switcher**: Add an accessible language toggle component in the admin topbar that updates cookies, updates document attributes, and refreshes the application view cleanly.
4. **Zero Fallbacks & Strict Types**: Eliminate all silent fallback operators (`?? 'fallback string'`) in translation access, enforcing compile-time type safety across all locales.

---

## Technical Context

**Language/Version**: TypeScript 5.x, React 19, Next.js 16.4.3 (App Router, Turbopack)  
**Primary Dependencies**: Next.js, Lucide React, Radix UI Dialog, Tailwind CSS  
**Storage**: HTTP Cookie (`NEXT_LOCALE`), `document.cookie`  
**Testing**: Vitest (`pnpm test`), TypeScript (`tsc --noEmit`), ESLint (`pnpm lint`)  
**Target Platform**: Web (modern desktop and tablet browsers, RTL & LTR bilingual)  
**Project Type**: Full-stack Next.js Healthcare Portal  
**Performance Goals**: Instantaneous language switching with zero layout shift (CLS < 0.05), clean SSR hydration  
**Constraints**: Zero silent fallbacks (Constitution Principle I), strict types without `any` (Constitution Principle VI), no backward-compatibility workarounds (Constitution Principle IV)  
**Scale/Scope**: All admin views (`/admin/*`), admin sidebar navigation, topbar context pills, and reception desk  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **I. Fail Loud (Never Silent Fallbacks)**: Eliminated all `?? 'fallback'` multi-tier chains in favor of strictly-typed, required dictionary keys across all supported locales.
- [x] **II. No Hardcoded Values**: All navigation labels, roles, badges, topbar pills, and quick search placeholders moved to centralized typed dictionaries in `src/lib/i18n/dictionaries.ts`.
- [x] **III. Plan Before Act**: Documented root causes, architecture decisions, data models, contracts, and plan prior to writing code.
- [x] **IV. Non-Destructive External Integration**: Preserved ERPNext MariaDB doctor and service entity structures while standardizing UI category and badge presentation.
- [x] **V. SOLID Architecture & View-Component Separation**: Created a modular `AdminLanguageSwitcher` reusable widget, decoupled from full-screen view state.
- [x] **VI. Strict Type Safety**: No `any` used; all dictionary keys validated by compile-time interfaces (`AdminShellTranslations`).
- [x] **VII. Test-Driven Verification & Quality Gate**: Added automated unit tests in `test/admin-shell-localization.test.ts` to verify complete bilingual parity.

---

## Project Structure

### Documentation (this feature)

```text
specs/047-locale-architecture-refactor/
├── spec.md              # Requirements and user scenarios
├── plan.md              # This implementation plan
├── research.md          # Root cause analysis & architecture decisions
├── data-model.md        # Translation schemas and dictionary interfaces
├── contracts/           # Boundary contracts
│   └── admin-shell-localization.contract.ts
├── quickstart.md        # Verification guide
└── tasks.md             # (To be generated in Phase 2)
```

### Source Code Modifications

```text
src/
├── lib/
│   └── i18n/
│       ├── dictionaries.ts       # Add AdminShellTranslations interface & implement for eg, sa, en
│       └── LocaleContext.tsx     # Clean up locale detection, persistLocale, and direction sync
├── components/
│   └── admin/
│       ├── AdminSidebar.tsx             # Consume useSafeLocale().t.adminShell; localize all groups & items
│       ├── AdminTopBarContextPills.tsx  # Dynamic time formatting & localized labels
│       ├── AdminLanguageSwitcher.tsx    # New: Interactive topbar language toggle
│       └── CommandPalette.tsx           # Localize quick search trigger and dialog
└── app/
    └── admin/
        └── layout.tsx            # Replace hardcoded dir="rtl" with dynamic direction from locale cookie
```

---

## Implementation Phases

### Phase 1: Foundational Dictionaries & Type Definitions
- Define `AdminShellTranslations` interface in `src/lib/i18n/dictionaries.ts`.
- Populate `adminShell` with full Arabic (`egTranslations`, `saTranslations`) and English (`enTranslations`) values.
- Verify that `PortalTranslations` strictly requires `adminShell`.

### Phase 2: Dynamic Direction & Layout Modernization
- In `src/app/admin/layout.tsx`, read `NEXT_LOCALE` from cookies on the server.
- Remove hardcoded `dir="rtl"` on `admin-root` and compute `dir={isEn ? 'ltr' : 'rtl'}`.
- Ensure `AdminBodyClass` or root tags reflect active direction without FOUC.

### Phase 3: Shell Components Localization
- Refactor `AdminSidebar.tsx`:
  - Consume `useSafeLocale()`.
  - Replace hardcoded Arabic `navGroups` and `roleLabel` with `t.adminShell.*`.
- Refactor `AdminTopBarContextPills.tsx`:
  - Consume `useSafeLocale()`.
  - Format working hours using the active locale instead of hardcoded `'ar'`.
  - Replace hardcoded badges with `t.adminShell.topBar.*`.
- Refactor `CommandPalette.tsx`:
  - Localize button title, placeholder, and dialog direction.

### Phase 4: Admin TopBar Language Switcher Component
- Create `src/components/admin/AdminLanguageSwitcher.tsx`.
- Insert into the header row next to `CommandPalette` and `NotificationBell`.
- Provide smooth, instant toggle between `العربية` and `English` with cookie persistence and router refresh.

### Phase 5: Verification & Quality Gate
- Run unit test suite: `pnpm test test/admin-shell-localization.test.ts`.
- Run type check: `npx tsc --noEmit`.
- Run linter on modified files: `npx eslint ...`.
- Run production build: `pnpm build`.
