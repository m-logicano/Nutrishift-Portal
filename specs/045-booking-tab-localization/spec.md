# Feature Specification: Appointments Booking Tab Localization

**Feature Branch**: `045-booking-tab-localization`
**Created**: 2026-11-10
**Status**: Draft
**Input**: Fix localization failure in texts across `http://localhost:3001/admin/appointments?tab=booking`

---

## User Scenarios & Testing

### User Story 1 - Quick Booking Form Main Fields, Package Banners & Addons Localization (Priority: P1)

As a multilingual receptionist or staff member using the Nutrishift Admin Portal,
When I navigate to `http://localhost:3001/admin/appointments?tab=booking` in English (`locale=en`) or any Arabic dialect (`ar`, `eg`, `sa`, `ae`),
I want all labels, total duration indicators, active entitlement package balances, primary service headers, and add-on services/summaries to display in the correct active language without raw hardcoded Arabic or missing fallback leaks.

**Why this priority**:
The booking form is the core operational interface for front-desk receptionists. Having hardcoded Arabic text in English mode or untranslated keys breaks the usability and accessibility for English-speaking or international clinical staff.

**Independent Test**:
Switch portal locale to English (`en`) and load `/admin/appointments?tab=booking`. Verify that:
- Header badge displays `Total Duration: X mins` (not `إجمالي المدة: X دقيقة`).
- If an active package exists, displays `Active Patient Package: ...`, `Active`, `Session Balance: ...`, `Deduct from package balance (0 EGP)`.
- Primary service header displays `Primary Clinical Service *` (or `Clinical Service Type *`).
- Add-ons summary displays `Total added: +X mins · +Y EGP` and `Click here to browse and add complementary services...`.
- Add-on card badges display `Add-on`, duration in mins, fees in EGP, and delete tooltips in English.
- Summary card displays `(Covered by package)` and `X m` / `mins`.
- Submit button loading spinner displays `Confirming appointment booking...`.

**Acceptance Scenarios**:
1. **Given** the user selects locale `en`, **When** viewing the booking form, **Then** all form sections, helper notes, durations, currencies, and button states are rendered in English.
2. **Given** the user selects locale `eg` or `sa`, **When** viewing the booking form, **Then** all texts render in idiomatic Arabic matching the clinic's regional dictionary.

---

### User Story 2 - Full Localization of Financial Payment Control (Priority: P1)

As a receptionist processing payments during appointment creation,
When I select a service on the booking tab,
I want the financial payment timing options, payment methods, preset discounts, stepper buttons, and insurance coverage forms to render fully in the active language.

**Why this priority**:
`FinancialPaymentControl` was completely untranslated with hardcoded Arabic text for every label, button, and placeholder, causing total localization failure in English.

**Independent Test**:
Select a service with gross fee in English mode:
- Payment timing decisions: `Pay Immediately`, `Collect Later (Desk)`, `Health Insurance`, `Complimentary (Follow-up)`.
- Payment modes: `Cash`, `Card / POS`, `InstaPay`, `Vodafone Cash`, `Bank Transfer`, `Medical Insurance`.
- Presets: `Full Balance ({net} EGP)`, `75%`, `Half`, `25%`, `Zero (0 EGP)`, `Custom Amount`.
- Stepper buttons: `Decrease 50 EGP`, `Increase 50 EGP`, currency `EGP`.
- Insurance section: `Insurance Company`, `Policy / Card Number`, `Copay Amount (EGP)`, `Amount Paid in Cash`.
- Reference field: `Receipt No. / Transaction Ref (Optional)`.

**Acceptance Scenarios**:
1. **Given** locale is `en`, **When** the financial payment box is displayed, **Then** all labels, timing tabs, payment methods, presets, currency symbols, and stepper titles are rendered in English.
2. **Given** locale is Arabic (`eg`, `sa`, `ar`), **When** the financial payment box is displayed, **Then** all labels render in proper Arabic with correct `ج.م` notation.

---

### User Story 3 - Appointments Desk Header Actions & Tabs Localization (Priority: P2)

As a clinic administrator viewing `/admin/appointments`,
I want the top-level actions ("Quick Appointment" button and "Calendar & Capacity" tab) to be properly localized.

**Why this priority**:
The parent component `AppointmentsDeskManager` houses the view switcher and quick-action buttons; hardcoded Arabic text in the header makes the entire screen look broken in English.

**Independent Test**:
In English mode, verify:
- Quick booking button displays `Quick Appointment` with calendar plus icon.
- Calendar tab displays `Calendar & Capacity`.
- Booking tab displays `Book New Appointment`.
- Directory tab displays `Appointments Schedule`.

**Acceptance Scenarios**:
1. **Given** locale is `en`, **When** viewing `/admin/appointments`, **Then** the header action button displays `Quick Appointment` and the calendar tab displays `Calendar & Capacity`.
2. **Given** locale is `ar` / `eg`, **When** viewing `/admin/appointments`, **Then** the button displays `حجز موعد سريع` and the calendar tab displays `التقويم وسعة الأطباء`.

---

### User Story 4 - Patient Search Combobox Empty & Loading States (Priority: P2)

As a receptionist searching for patients in the booking form,
When I type a query with no matches or view an empty patient directory,
I want the empty state messages and helper texts to display in the selected locale.

**Why this priority**:
Empty states had fallback strings hardcoded in Arabic.

**Acceptance Scenarios**:
1. **Given** locale is `en` and search yields no results, **Then** it displays `No results for "{query}"` or `No registered patients found`.

---

## Technical Requirements & Constitution Alignment

- **Constitution Principle II (No Hardcoded Strings in Code)**: All UI copy, placeholders, labels, and aria labels must reside in `/src/copy/appointments.ts` and `src/lib/i18n/dictionaries.ts`.
- **Fail Loud & Strict Types**: No missing properties on dictionary interfaces. All keys must be declared in `PortalTranslations['reception']` and typed in `APPOINTMENTS_COPY`.
- **Zero Calculation Regressions**: Only presentation copy, accessibility labels, and tooltips are changed; payment calculation algorithms, debounce logic, and mutation actions must remain untouched.
