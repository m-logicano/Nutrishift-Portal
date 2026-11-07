# Feature Spec: Doctor Service Customization & Appointment Booking Integration

**Feature ID**: 029  
**Status**: Planning  
**Branch**: `029-doctor-service-customization-booking-integration`  
**Author**: Antigravity Pair Programmer  
**Date**: 2026-11-06  
**Parent Epic**: Clinical & Financial Catalog Hub (`/admin/catalog`)

---

## 1. Overview & Business Intent

In Nutrishift, medical and nutritional services (consultations, follow-ups, InBody scans, nutritional programs) can be customized per practitioner via `/admin/catalog/practitioners`. Administrators configure:
1. **Allowed Services (`allowed_service_ids`)**: Which specific services each doctor is certified or scheduled to offer (e.g. Dr. Mahmoud only offers `new_visit` and `SRV-COUNSELING`).
2. **Custom Fees & Durations (`service_overrides`)**: Doctor-specific consultation pricing in EGP/USD and consultation durations (e.g. 15 minutes instead of the default 30 minutes).
3. **Availability Toggles (`is_available`)**: Explicitly enabling or disabling individual services for a given doctor.
4. **Buffer Times (`buffer_minutes`)**: Rest intervals between patient consultations.

While these customizations are persisted in `defaults.practitionerCustomizations` (Redis & ClinicDefaults), the front-desk appointment booking engine (`QuickBookingForm` and `QuickAppointmentDialog`) and backend slot generator currently fail to reflect them:
- The UI filters services using an obsolete empty setting (`defaults.practitionerServices`) instead of `defaults.practitionerCustomizations`.
- Service cards, duration sums, and gross fee calculations use base catalog values rather than the doctor's overrides.
- Slot fetching and booking actions fall through to base catalog defaults because practitioner ID lookups lack normalization across formats (e.g. `'Mahmoud Mostafa'` vs `'dr-mahmoud-mostafa'`), and `getAvailableSlots` queries a non-existent ERPNext table instead of the cached customization matrix.

This feature binds doctor service customizations end-to-end across the appointment booking lifecycle: from UI card rendering and category filtering to slot generation, price calculation, and financial snapshot creation.

---

## 2. Problem Statement & Root Cause Analysis

### Identified Architectural & Implementation Gaps:
1. **Obsolete Setting Reference in Booking UI**:
   - `QuickBookingForm.tsx` and `QuickAppointmentDialog.tsx` rely on `defaults.practitionerServices[practitionerId]` (legacy empty map) instead of `defaults.practitionerCustomizations[practitionerId]?.allowed_service_ids`. As a result, doctor service restrictions are completely bypassed.
2. **Missing Override Application in UI Display & Totals**:
   - Service cards in `QuickBookingForm` render `item.standard_rate_egp` and `item.duration_minutes` directly.
   - `totalDurationMinutes` and `totalGrossFee` calculations do not inspect `service_overrides`.
   - `ReceptionSlotGrid` receives the uncustomized duration (e.g. 30 min instead of Dr. Mahmoud's configured 15 min), generating slots with incorrect widths.
3. **Slot Availability Action Failure**:
   - `getAvailableSlots` in `get-available-slots.action.ts` calls `getPractitionerOverrides()`, which queries ERPNext DocType `Healthcare Practitioner Item Override` (which does not exist in Frappe). It catches and ignores this, falling back to catalog defaults and ignoring `getDoctorCustomizationsFromCache()`.
4. **Practitioner ID Inconsistencies**:
   - In Redis, customizations are keyed by the doctor's document name (e.g., `'Mahmoud Mostafa'`).
   - If a caller, URL param, or component passes `'dr-mahmoud-mostafa'` or `'dr_mahmoud'`, direct dictionary index lookups (`customizations[id]`) return `undefined`. Normalization and resilient resolution are required.

---

## 3. Goals & Non-Goals

### Goals
- **Unified Doctor Customization Resolver**: Provide a canonical helper `resolveDoctorCustomization(customizations, practitionerId)` that matches exact and normalized practitioner IDs across all surfaces.
- **Dynamic Booking UI Filtering & Overrides**:
  - `QuickBookingForm` and `QuickAppointmentDialog` filter available services based on `allowed_service_ids` (when specified) and `service_overrides[id].is_available !== false`.
  - Service selection cards display doctor-customized rate and duration with a clear visual badge ("تخصيص الطبيب" / Doctor Override) when overridden.
  - Automatically reset selected service if switching doctors renders the previous selection invalid.
- **Accurate Slot Generation**:
  - `ReceptionSlotGrid` receives `requiredDurationMinutes` calculated with doctor overrides.
  - `getAvailableSlots` server action directly resolves effective duration from `getDoctorCustomizationsFromCache()`.
- **Accurate Financial & Payment Calculation**:
  - `totalGrossFee` in booking form and `FinancialPaymentControl` uses custom doctor fees.
  - Initial `MultiServicePriceSnapshot` captures overridden rates and durations.

### Non-Goals
- Modifying ERPNext Healthcare Practitioner core DocType schema.
- Changing composite package redemption logic (already completed in Feature 008).

---

## 4. User Scenarios & Acceptance Criteria

### User Scenario 1: Receptionist Selects Doctor with Restricted Services (Priority: P1)
* **Given** Dr. Mahmoud has `allowed_service_ids: ["new_visit"]` in `/admin/catalog/practitioners`,
* **When** a receptionist opens `QuickBookingForm` or `QuickAppointmentDialog` and selects "د. محمود مصطفى",
* **Then** only "كشف عيادة جديد" (`new_visit`) is displayed in the service catalog (all other services are excluded),
* **And** if switching from another doctor where an excluded service was selected, the selection automatically updates to the first available service.

### User Scenario 2: Customized Consultation Duration & Rate on Service Cards (Priority: P1)
* **Given** Dr. Mahmoud has a customized duration of 15 minutes and custom rate of 600 EGP for `new_visit` (default: 30 min, 200 EGP),
* **When** reception views the service card in `QuickBookingForm` under Dr. Mahmoud,
* **Then** the card displays "600 EGP" and "15 دقيقة", along with a badge indicating customized doctor terms,
* **And** `totalDurationMinutes` calculates 15 minutes,
* **And** the slot grid presents 15-minute appointment slots.

### User Scenario 3: Slot Generation Server Action Resolution (Priority: P1)
* **Given** `getAvailableSlotsAction` is invoked with `practitionerId: "Mahmoud Mostafa"` (or `"dr-mahmoud-mostafa"`) and `catalogItemId: "new_visit"`,
* **When** slots are calculated on the server,
* **Then** the action resolves the 15-minute custom duration and doctor buffer time from `getDoctorCustomizationsFromCache()`, returning slots aligned with the 15-minute interval.

### User Scenario 4: Booking Multi-Service Visit with Overrides (Priority: P1)
* **Given** a multi-service booking with Dr. Mahmoud (`new_visit` [15 min, 600 EGP] + `srv-inbody` [10 min, 150 EGP]),
* **When** reception books the appointment,
* **Then** `bookAppointment` calculates total duration as 25 minutes, locks in a snapshot of 750 EGP with `has_practitioner_overrides = true`, and stores the immutable snapshot in ERPNext.
