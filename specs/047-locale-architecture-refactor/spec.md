# Feature Specification: 047-locale-architecture-refactor

**Feature Branch**: `047-locale-architecture-refactor`  
**Created**: 2026-11-11  
**Status**: Ready for Planning  
**Input**: "want to revies lcole managemnt in app; 2 - hecvk why see english with arabivc text; 3 - want clean dynam,ic scallsaeb archoiture ebst practise noi fallback and no bakcwar comiupatluity want to fix root causes not cover up mistakes"

---

## 1. Problem Statement & Root Cause Review

The application currently produces a fragmented, mixed-language user experience (e.g. Arabic sidebar and topbar simultaneously displayed with English desk tabs, English form fields, English service category badges, and Arabic database entities) due to 5 architectural flaws:

1. **Hardcoded Layout Direction**: `src/app/admin/layout.tsx` hardcodes `dir="rtl"` on `div.admin-root`, overriding the root `<html>` direction and forcing an RTL layout regardless of the active locale.
2. **Un-localized Admin Shell**: `AdminSidebar.tsx`, `AdminTopBarContextPills.tsx`, and `CommandPalette.tsx` contain 100% hardcoded Arabic strings and are not wired into the application's locale system.
3. **Fragmented Dictionary Sources**: Translations are scattered between `src/lib/i18n/dictionaries.ts` (`PortalTranslations`) and multiple loose files in `src/copy/` (`APPOINTMENTS_COPY`, `SETTINGS_COPY`, `COMPANIES_COPY`), leading to inconsistent keys, dialect mismatches, and pervasive silent fallbacks (`?? 'fallback'`) that violate Constitution Principle I (Fail Loud).
4. **No Admin Locale Switcher & Cookie Trapping**: The admin interface lacks an explicit language toggle. If a client cookie or `localStorage` sets `NEXT_LOCALE=en`, the admin page body resolves to English while the shell remains Arabic, with no mechanism for clinic staff to switch or synchronize languages.
5. **Entity-Level Display Disconnect**: Catalog items and practitioner names stored in MariaDB in Arabic are juxtaposed with English UI category chips and badges without explicit presentation harmonization.

---

## 2. Architectural Objectives (No Fallbacks, No Backward Compatibility Workarounds)

- **Single Source of Truth**: Unified locale provider with deterministic detection: Cookie (`NEXT_LOCALE`) → URL override (`?locale=`) → Default (`ar`).
- **Zero Silent Fallbacks**: Replace all `t.reception?.key ?? copy.alt?.key ?? 'literal'` with strict, compile-time typed dictionary lookups. Missing keys in any supported locale fail at compile time or throw explicitly at runtime.
- **Synchronized Shell & Layout**: `AdminLayout`, `AdminSidebar`, `AdminTopBarContextPills`, and all child views dynamically derive their direction (`rtl` vs `ltr`) and labels from the single active locale.
- **TopBar Language Switcher**: Add an interactive, accessible language switcher (`العربية` / `English`) directly in the admin topbar that updates cookies, triggers full re-render, and flips the document layout cleanly.
- **Dynamic Entity Presentation**: Establish clean formatting rules for doctor and service entities so localized labels and database content coexist coherently.

---

## 3. User Scenarios & Acceptance Criteria

### User Story 1 - Unified Admin Shell Localization & Synchronized Direction (Priority: P1)

**Goal**: As clinic administrative staff, when I view the admin portal in Arabic (`ar`/`eg`/`sa`), the entire interface—including sidebar, navigation groups, topbar shift pills, search palette, and desk tabs—renders consistently in Arabic with right-to-left (`rtl`) layout; when switched to English (`en`), the entire interface renders in English with left-to-right (`ltr`) layout.

**Acceptance Scenarios**:
1. **Given** the active locale is Arabic (`ar` or `eg`), **When** an administrator navigates to `/admin/appointments?tab=booking`, **Then** the sidebar displays Arabic navigation groups, the topbar displays Arabic shift pills, the booking desk displays Arabic headers, and `dir="rtl"` is applied from the root.
2. **Given** the active locale is English (`en`), **When** an administrator navigates to `/admin/appointments?tab=booking`, **Then** the sidebar displays English navigation labels, the topbar displays English shift pills, the booking desk displays English headers, and `dir="ltr"` is applied cleanly with no hardcoded RTL overrides.
3. **Given** any view in the admin portal, **When** rendering UI text, **Then** no component shall use silent nullish fallbacks to mask missing translations.

---

### User Story 2 - Interactive Admin Language Switcher & Cookie Sync (Priority: P1)

**Goal**: As a clinic operator or practitioner, I can switch between Arabic and English directly from the admin topbar at any time, immediately updating the cookie, document direction, and re-rendering all UI components without stale mixed states.

**Acceptance Scenarios**:
1. **Given** the admin topbar, **When** viewing the header on any screen size, **Then** an explicit language toggle button (`AR` / `EN`) is visible and accessible.
2. **Given** the user clicks the language toggle to switch from Arabic to English, **When** clicked, **Then** `NEXT_LOCALE=en` cookie is persisted, `document.documentElement.dir` updates to `ltr`, `lang` updates to `en`, and the active page re-renders in pure English.
3. **Given** the user switches from English to Arabic, **When** clicked, **Then** `NEXT_LOCALE=ar` cookie is persisted, `dir` updates to `rtl`, and all components re-render in Arabic.

---

### User Story 3 - Elimination of Fragmented Dictionaries & Fail-Loud Translation Contract (Priority: P2)

**Goal**: As a developer, I want all admin and portal translations to adhere to a single consolidated dictionary contract with zero silent fallbacks, ensuring missing keys trigger immediate build/type errors.

**Acceptance Scenarios**:
1. **Given** any component requiring translations, **When** consuming the locale context, **Then** it consumes from a single typed dictionary contract.
2. **Given** an unsupported or missing dictionary key, **When** evaluated, **Then** TypeScript raises a compile-time error, preventing runtime display of untranslated string fallbacks.

---

## 4. Quality & Verification Gates

- Complete bilingual parity across `ar` and `en` for all admin sidebar items, topbar pills, search shortcuts, and desk tabs.
- Full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- Zero visual mixing of Arabic sidebar with English content or vice versa.
