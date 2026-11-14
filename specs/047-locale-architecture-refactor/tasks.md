# Tasks: Unified Scalable Locale Architecture (Feature 047)

**Input**: Design documents from `specs/047-locale-architecture-refactor/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`  
**Target URL**: `http://localhost:3001/admin/appointments?tab=booking` & Admin Shell

---

## Phase 1: Foundational Dictionaries (Blocking Prerequisites)

**Purpose**: Establish centralized typed copy dictionaries and testing harness before components consume them.

- [X] T001 Define `AdminShellTranslations` interface in `src/lib/i18n/dictionaries.ts` covering roles, navigation groups, nav items, badges, and topbar text.
- [X] T002 Implement `adminShell` across `egTranslations`, `saTranslations`, and `enTranslations` in `src/lib/i18n/dictionaries.ts` with complete bilingual parity.
- [X] T003 Create unit test suite in `test/admin-shell-localization.test.ts` to assert dictionary completeness, dialect detection, and contract constraints.

---

## Phase 2: User Story 1 - Dynamic Direction & Admin Shell Localization (Priority: P1) 🎯 MVP

**Goal**: Eliminate hardcoded `dir="rtl"` in the admin shell and dynamically render the entire admin layout, sidebar, topbar context pills, and command palette in the active locale.

**Independent Test**: Switch locale between Arabic and English; verify the layout flips direction (`rtl` vs `ltr`), sidebar navigation groups render in the active language, and topbar shift pills update without hardcoded Arabic.

- [X] T004 [US1] Remove hardcoded `dir="rtl"` in `src/app/admin/layout.tsx`; read server cookie `NEXT_LOCALE` and dynamically compute `dir={isEn ? 'ltr' : 'rtl'}` and `lang={isEn ? 'en' : 'ar'}`.
- [X] T005 [US1] Refactor `src/components/admin/AdminSidebar.tsx` to consume `useSafeLocale().t.adminShell` for all navigation groups, items, and staff role badges.
- [X] T006 [US1] Refactor `src/components/admin/AdminTopBarContextPills.tsx` to consume `useSafeLocale()`, format shift working hours with the active `locale`, and translate status badges.
- [X] T007 [US1] Refactor `src/components/admin/CommandPalette.tsx` to consume `t.adminShell.topBar` for trigger text, shortcut tooltip, dialog search input placeholder, and dynamic direction `dir={isEn ? 'ltr' : 'rtl'}`.

---

## Phase 3: User Story 2 - Interactive Admin Language Switcher (Priority: P1)

**Goal**: Provide a clean, accessible topbar language switcher allowing clinic staff to toggle between Arabic (`العربية`) and English (`English`), persisting cookies and synchronizing document direction seamlessly.

**Independent Test**: Click language switcher in admin topbar; verify immediate switch between Arabic and English across sidebar, topbar, and booking content, with persistent cookie and URL reload.

- [X] T008 [US2] Create `src/components/admin/AdminLanguageSwitcher.tsx` with toggle button, active language indicator, cookie persistence (`NEXT_LOCALE`), document attribute sync, and router refresh.
- [X] T009 [US2] Integrate `AdminLanguageSwitcher` into `src/app/admin/layout.tsx` desktop topbar header alongside `CommandPalette` and `NotificationBell`.
- [X] T010 [US2] Integrate `AdminLanguageSwitcher` and localize navigation links, role badges, and dynamic direction `dir={isEn ? 'ltr' : 'rtl'}` in `src/components/admin/MobileNavDrawer.tsx`.

---

## Phase 4: User Story 3 - Elimination of Silent Fallbacks & Contract Enforcement (Priority: P2)

**Goal**: Remove multi-tier fallback chains (`?? 'fallback string'`) across admin booking views to enforce Constitution Principle I (Fail Loud) and ensure strict type-checked translation access.

**Independent Test**: Code audit and unit test validation confirming zero `?? 'hardcoded fallback'` strings remain in `QuickBookingForm`, `AppointmentsDeskManager`, or `PatientSearchCombobox`.

- [X] T011 [US3] Remove multi-tier silent fallback operators (`?? 'literal'`) in `src/components/admin/QuickBookingForm.tsx`, `src/components/admin/AppointmentsDeskManager.tsx`, and `src/components/admin/PatientSearchCombobox.tsx`, binding strictly to typed dictionary keys.
- [X] T012 [US3] Harmonize doctor customization badges and catalog duration/currency presentation in `src/components/admin/QuickBookingForm.tsx` to prevent per-word language fragmentation.

---

## Phase 5: Verification & Quality Gate

**Goal**: Verify zero regressions and validate bilingual behavior across all admin views.

- [X] T013 Run unit test suite: `pnpm test test/admin-shell-localization.test.ts test/booking-tab-localization.test.ts test/admin-sidebar.test.ts test/admin-topbar-context.test.ts`.
- [X] T014 Run static type check: `npx tsc --noEmit`.
- [X] T015 Run linter on modified files: `npx eslint src/lib/i18n/dictionaries.ts src/app/admin/layout.tsx src/components/admin/AdminSidebar.tsx src/components/admin/AdminTopBarContextPills.tsx src/components/admin/AdminLanguageSwitcher.tsx src/components/admin/CommandPalette.tsx src/components/admin/MobileNavDrawer.tsx src/components/admin/QuickBookingForm.tsx src/components/admin/PatientSearchCombobox.tsx src/components/admin/AppointmentsDeskManager.tsx`.
- [X] T016 Run full Next.js production build: `pnpm build`.
