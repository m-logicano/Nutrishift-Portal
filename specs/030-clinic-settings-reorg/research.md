# Research & Architecture Decisions: Clinic Settings Reorganization & Missing Views

**Feature ID**: 029  
**Feature Branch**: `029-clinic-settings-reorg`  
**Date**: 2026-11-06  

---

## 1. Context & Architectural Analysis

### 1.1 Current Architecture & Pain Points
In Nutrishift-Portal:
- The entire settings experience was centered around `/admin/settings/page.tsx`.
- Over multiple feature cycles, this single page became the catch-all for:
  1. Facility operating hours & branch name (`ClinicSettingsForm`).
  2. Queue timing and delay thresholds (`queueTimingSettings`).
  3. TV waiting room display modal trigger (`CustomizeQueueNotesModal`).
  4. Catalog item groups filtering & package codes (`CatalogConfigPanel`).
  5. Doctor commission contracts matrix (`PractitionerCommissionPanel`).
  6. Raw JSON ERPNext Note viewer.
- This violated several core architectural principles:
  - **Single Responsibility Principle (SRP)**: Financial commissions, catalog classification, and facility address do not change for the same reasons.
  - **Nested Routes Over Query Tabs & Overfetching**: Putting all these heavy forms on one page forced the server component to load `getClinicDefaults()`, `getCatalogItems()`, and all doctor records simultaneously on every visit.
  - **Lack of Dedicated Domain Views**: Important settings like Clinic Branding (logo, contact, address), TV Screen Marquee CRUD, Currency Exchange Rates, and Online Booking Policies had no dedicated pages.

### 1.2 Benchmark Analysis: `mdiprove-local` & Modern HMS Patterns
In the reference codebase `mdiprove-local`:
- General Settings (`resources/views/settings/general.blade.php`) handles: App name, Company name, Email, Phone, Address, Working days/hours, Currency, About us, App logo, and Favicon.
- Currency Settings (`resources/views/currency_settings/`) is a dedicated controller & view for managing currencies and symbols.
- Credentials / Integrations (`resources/views/settings/Credentials.blade.php`) manages external payment gateways (Stripe, PayPal, Razorpay) and telehealth (Zoom).
- Google Integrations (`resources/views/settings/google-integration.blade.php`) manages Google Calendar and reCAPTCHA.
- Module toggles (`resources/views/settings/modules_table.blade.php`) handles feature flags.

Nutrishift improves upon this architecture with Next.js App Router nested routes, Server Components, and granular Redis caching backed by ERPNext DocType storage.

---

## 2. Key Decisions & Rationales

### Decision 1: Domain-Driven Nested Routes Hierarchy
- **Decision**: Decompose `/admin/settings` into 8 dedicated sub-routes:
  1. `/admin/settings/general`: Clinic Profile, Branding, Legal identity, Physical address, and Operating hours.
  2. `/admin/settings/queue-display`: Queue timing parameters, Adaptive doctor delay telemetry, and Live TV marquee announcements CRUD.
  3. `/admin/settings/currencies`: Organization base currency, Active multi-currencies, and FX conversion rates.
  4. `/admin/settings/booking-policies`: Appointment intake defaults, duration/slot rules, cancellation/rescheduling horizons, and slot hold timeouts.
  5. `/admin/settings/privileges`: Dynamic Roles & Privileges matrix (already existing).
  6. `/admin/settings/staff`: Staff accounts & role assignments (already existing).
  7. `/admin/settings/holidays`: Official public holidays calendar (already existing).
  8. `/admin/settings/audit`: Security audit ledger (already existing).
  9. `/admin/settings/integrations`: Health and connectivity status for ERPNext, Redis, Communications providers, and Payment gateways.
  10. `/admin/settings/system`: Diagnostic viewer for ERPNext Note JSON schema and Redis cache management.
- **Rationale**:
  - Eliminates overfetching: each view only fetches what it renders.
  - Independent bookmarking and direct linking.
  - Aligns with `engineering-principles.md §8` and Constitution Principle V.
- **Alternatives Considered**:
  - *Keep a single page with in-page accordion or query tabs (`?tab=...`)*: Rejected. Violates non-negotiable nested routes rule; creates messy client state and prevents streaming.

### Decision 2: Relocating Out-of-Place Panels
- **Decision**:
  - `CatalogConfigPanel` belongs in `/admin/catalog/services` or `/admin/settings/currencies` (for FX rate). We will keep an accessible link or dedicated tab for pricing policies, but remove the catalog item group filter from general settings and link to the Catalog Hub.
  - `PractitionerCommissionPanel` belongs in `/admin/financial/accruals` (Doctor Accruals & Commission Ledger). We add a clean redirect/notice card directing users to the proper financial ledger.
- **Rationale**:
  - Clinic administrators managing general settings should not accidentally alter doctor commission contracts or break catalog item group visibility.

### Decision 3: Backwards-Compatible Non-Destructive Data Model
- **Decision**: Extend `ClinicDefaultsSchema` in `src/modules/admin/clinic-settings.ts` with typed sub-schemas for:
  - `clinicProfile`: `{ nameAr, nameEn, legalName, taxId, commercialReg, phone, phoneSecondary, whatsapp, email, supportEmail, addressStreet, city, state, country, postalCode, googleMapsUrl, logoUrl, faviconUrl }`
  - `bookingPolicies`: `{ defaultDurationMinutes, slotIntervalMinutes, advanceBookingMaxDays, cancellationCutoffHours, reschedulingCutoffHours, slotHoldTimeoutMinutes, autoConfirmOnlineBookings }`
  - `currencySettings`: `{ baseCurrency, supportedCurrencies, fxRates: Record<string, number> }`
- **Rationale**:
  - All new fields have safe Zod defaults.
  - Existing callers of `getClinicDefaults()` continue to receive all settings without breaking changes.
  - Single write actions can update individual sub-schemas or the entire note.

### Decision 4: Two-Level Categorized Navigation
- **Decision**: Update `SettingsNavTabs.tsx` to group navigation links into logical categories with badges:
  - 🏢 **الهوية والتشغيل**: هوية العيادة (`/general`), صالة الانتظار والشاشات (`/queue-display`), سياسات الحجز (`/booking-policies`), العملات وأسعار الصرف (`/currencies`).
  - 👥 **الطاقم والصلاحيات**: مصفوفة الصلاحيات (`/privileges`), حسابات الطاقم (`/staff`), العطلات الرسمية (`/holidays`).
  - 🔒 **الأمان والنظام**: سجل العمليات (`/audit`), بوابات الربط والتكاملات (`/integrations`), ملف التكوين والتشخيص (`/system`).
- **Rationale**:
  - Reduces cognitive load from a flat list of 10+ tabs into 3 clear domains.
  - Responsive horizontal scrolling with clean active indicators.
