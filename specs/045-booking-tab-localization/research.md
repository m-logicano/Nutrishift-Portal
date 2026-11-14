# Research: Appointments Booking Tab Localization

**Feature**: `045-booking-tab-localization`
**Date**: 2026-11-10

---

## Technical Context & Decisions

### Decision 1: Localization Data Architecture & Constitution Alignment
- **Problem**: UI text in `QuickBookingForm`, `AppointmentsDeskManager`, and `FinancialPaymentControl` contains hardcoded Arabic strings or relies on missing properties in `t.reception`, which fall back to hardcoded Arabic strings regardless of the selected locale (`en` vs `ar`/`eg`/`sa`/`ae`).
- **Options Evaluated**:
  1. *Inline ternary conditions everywhere* (e.g., `locale === 'en' ? 'Quick Booking' : 'حجز موعد سريع'`).
     - *Drawback*: Violates Constitution Principle II (No Hardcoded Values) and does not scale across regional Arabic dialects (`eg`, `sa`, `ae`).
  2. *Only update `src/lib/i18n/dictionaries.ts`*.
     - *Drawback*: `dictionaries.ts` is 2,200+ lines and defines top-level portal translations. Appointments domain components already leverage `@/copy/appointments` (`APPOINTMENTS_COPY`) for deep feature-specific text.
  3. *Hybrid Cohesive Pattern (Selected)*:
     - Centralize feature-specific dictionaries (`desk`, `quickBooking`, `paymentControl`) in `src/copy/appointments.ts` for both `ar` and `en`.
     - Register missing top-level reception keys (`tabCalendar`, `quickAppointmentBtn`, `noPatientsYet`) in `PortalTranslations['reception']` across `src/lib/i18n/dictionaries.ts` (`saTranslations`, `egTranslations`, `enTranslations`).
     - In components, consume `useSafeLocale()`, determine `isAr = isArabicLocale(locale)`, and read from `APPOINTMENTS_COPY[isAr ? 'ar' : 'en']`.
- **Rationale**: Complies with Constitution Principle II, maintains single sources of truth, supports all 5 supported locales (`eg`, `sa`, `ae`, `ar`, `en`), and preserves strict type safety.

---

### Decision 2: FinancialPaymentControl Integration
- **Problem**: `FinancialPaymentControl.tsx` was written entirely with hardcoded Arabic strings and static arrays (`PAYMENT_PRESET_OPTIONS`, `PAYMENT_MODES`), without importing `useSafeLocale` or copy modules.
- **Options Evaluated**:
  1. *Pass all labels as props from parent components*.
     - *Drawback*: Unnecessary prop drilling into 4 different parent components (`AppointmentsDirectory`, `QuickAppointmentDialog`, `PatientQuickCardModal`, `QuickBookingForm`).
  2. *Dynamic resolution inside `FinancialPaymentControl` using `useSafeLocale()` (Selected)*:
     - `FinancialPaymentControl` is a client component (`'use client'`). It directly calls `useSafeLocale()`.
     - Static structures (`PAYMENT_MODES`, `PAYMENT_PRESET_OPTIONS`) are dynamically mapped using `copy.paymentControl` to resolve localized labels, accessibility strings, tooltips, and currency tokens (`ج.م` vs `EGP`).
- **Rationale**: Zero breaking changes to `FinancialPaymentControlProps`, self-contained localization, and immediate localization benefit across all 4 surfaces where `FinancialPaymentControl` is rendered.

---

### Decision 3: Arabic Dialect Normalization (`isArabicLocale`)
- **Problem**: Some components checked `locale === 'ar'` or `locale.startsWith('ar')`, which evaluates to `false` when `locale === 'eg'` (Egypt) or `locale === 'sa'` (Saudi Arabia) or `locale === 'ae'` (UAE), leading to incorrect fallback behavior.
- **Selected Solution**:
  - Always use `isArabicLocale(locale)` from `@/lib/formatters/time`, which properly treats `['ar', 'eg', 'sa', 'ae', ...]` as Arabic.
- **Rationale**: Prevents accidental fallback to English or inconsistent behavior across Nutrishift's regional branches.
