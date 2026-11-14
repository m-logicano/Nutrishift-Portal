# Research: Unified Scalable Locale Architecture & Root Cause Analysis

**Feature**: `047-locale-architecture-refactor`  
**Date**: 2026-11-11  

---

## 1. Root Cause Breakdown: Why English Appeared Mixed with Arabic

### Cause A: Hardcoded `dir="rtl"` in `AdminLayout` (`src/app/admin/layout.tsx`)
In `src/app/admin/layout.tsx`, line 36:
```tsx
<div
  className="admin-root min-h-screen bg-[#F8FAFC] text-slate-900 flex font-sans w-full"
  dir="rtl"
```
The server-rendered `AdminLayout` unconditionally forces `dir="rtl"`. Even when a user or cookie requested English (`locale = 'en'`), the admin shell forced a right-to-left physical layout.

### Cause B: Un-localized Admin Shell (`AdminSidebar` & `AdminTopBarContextPills`)
While recent fixes added English translations to `QuickBookingForm.tsx` and `AppointmentsDeskManager.tsx`, the outer navigation shell:
- `AdminSidebar.tsx`: Hardcoded all 4 navigation groups ("العمليات والمتابعة اليومية", "مركز التواصل", "مركز الإحالات الطبية", "مركز الإيرادات والخزينة") and all sub-items in static Arabic.
- `AdminTopBarContextPills.tsx`: Hardcoded `{ locale: 'ar' }` in time formatters and hardcoded Arabic badges ("الدوام", "متصل بالخادم").
- `CommandPalette.tsx`: Hardcoded Arabic placeholders and trigger text ("بحث سريع...").

When `useSafeLocale()` resolved to `locale === 'en'`:
- The booking form rendered in English.
- The sidebar rendered in Arabic.
- The topbar rendered in Arabic.
- The layout stayed in RTL.
- The database catalog items (services, doctor names) remained Arabic from ERPNext.

### Cause C: Cookie Trapping Without an Admin Language Toggle
There is no language toggle button in the entire Admin navigation bar. When a user visited the public portal and selected English (or tested English in a previous session), the cookie `NEXT_LOCALE=en` was stored. Upon entering `/admin/appointments`, the user was trapped in English for all components that read `useSafeLocale()`, but had no UI control to switch back to Arabic, nor did the admin shell support English.

### Cause D: Anti-Pattern of Silent Fallbacks (`?? 'literal'`)
Throughout `QuickBookingForm.tsx`, `PatientSearchCombobox.tsx`, and `AppointmentsDeskManager.tsx`, code was structured as:
```tsx
<span>{t.reception?.quickAppointmentBtn ?? copy.desk.quickAppointmentBtn ?? 'حجز موعد سريع'}</span>
```
This multi-tier fallback masks missing keys, produces dialect inconsistencies, and hides the true source of truth, directly violating Constitution Principle I (Fail Loud).

---

## 2. Technical Evaluation & Architecture Decisions

### Decision 1: Single Source of Truth for Locale Management
- **Decision**: The active locale MUST be determined by a single cookie (`NEXT_LOCALE`), initialized in `RootLayout` / `AdminLayout` on the server, and passed to `LocaleProvider`.
- **Direction & Attributes**: The document direction (`dir`) and language attribute (`lang`) are strictly computed from `LOCALES_CONFIG[locale].dir` and never hardcoded in any parent wrapper (`admin-root`, `layout.tsx`, etc.).

### Decision 2: Admin TopBar Language Switcher
- **Decision**: Introduce a dedicated client component `AdminLanguageSwitcher` placed in `AdminTopBarStartPills` or the topbar action row.
- **Behavior**:
  - Displays the current language with an interactive toggle (`العربية` / `EN`).
  - On click, calls `setLocale(nextLocale)`, which:
    1. Sets `NEXT_LOCALE` cookie with 365-day persistence.
    2. Updates `document.documentElement.lang` and `document.documentElement.dir`.
    3. Updates `LocaleContext` state.
    4. Invokes Next.js `router.refresh()` to ensure server components and server-rendered data re-render in the active locale.

### Decision 3: Complete Localization of `AdminSidebar` & Shell
- **Decision**: Create a dedicated typed dictionary `adminShell` in the dictionary system with full `ar` and `en` definitions for:
  - All navigation groups and module titles.
  - All navigation items and badges ("مباشر" / "Live", "جديد" / "New").
  - Role labels ("مدير النظام" / "System Admin", "مكتب الاستقبال" / "Reception Desk", etc.).
  - Shift status pills and command palette text.
- `AdminSidebar` and `AdminTopBarContextPills` will consume this dictionary directly via `useSafeLocale().t.adminShell`.

### Decision 4: Elimination of Dual Dictionaries and Fallbacks
- **Decision**: Unify dictionary schema into `PortalTranslations` in `src/lib/i18n/dictionaries.ts`.
- Sub-domain dictionaries (such as `appointments`, `reception`, `adminShell`, `financial`) must be fully typed and required across all registered locales (`eg`, `sa`, `en`).
- Remove redundant duplicate files in `src/copy/` where they duplicate `PortalTranslations`, and eliminate all silent fallback operators (`?? 'fallback string'`). If a key is accessed, it must exist in the type definition.

---

## 3. Direction & Bidirectional Layout Matrix

| Locale | Language Code | `dir` | Font Class | Sidebar Position | TopBar Direction |
|---|---|---|---|---|---|
| `ar` / `eg` / `sa` / `ae` | `ar` | `rtl` | `font-sans` (Cairo/Alexandria) | Right side | Start = Right, End = Left |
| `en` | `en` | `ltr` | `font-sans` (Plus Jakarta Sans) | Left side | Start = Left, End = Right |

The class `admin-root` will dynamically compute:
```tsx
<div className="admin-root min-h-screen bg-[#F8FAFC] text-slate-900 flex font-sans w-full" dir={config.dir}>
```
with zero hardcoded `dir="rtl"`.
