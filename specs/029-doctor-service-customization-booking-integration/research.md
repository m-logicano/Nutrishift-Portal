# Phase 0 Research: Doctor Service Customization & Appointment Booking Integration

**Feature**: `029-doctor-service-customization-booking-integration`  
**Date**: 2026-11-06  
**Status**: Completed  

---

## Unknowns & Investigation Findings

### 1. Doctor ID Matching Across Layers
* **Context**: In ERPNext, the `Healthcare Practitioner` record is named `Mahmoud Mostafa` with `practitioner_name: "Mahmoud Mostafa"`. In `ClinicDefaults.activePractitioners`, the entry is `{ id: 'Mahmoud Mostafa', name: 'د. محمود مصطفى', ... }`. Customizations saved from `/admin/catalog/practitioners` are saved as:
  ```json
  "defaults.practitionerCustomizations": {
    "Mahmoud Mostafa": { ... }
  }
  ```
  However, components, URLs, or external queries might pass IDs such as `'dr-mahmoud-mostafa'`, `'Mahmoud Mostafa'`, or `'mahmoud-mostafa'`.
* **Decision**: Create a dedicated resolver function `resolveDoctorCustomization(customizations, practitionerId)` in `src/modules/catalog/domain/practitioner-customization-resolver.ts`. It executes:
  1. Direct exact dictionary match: `customizations[practitionerId]`.
  2. Normalized alphanumeric match: `normalizePractitionerId(key) === normalizePractitionerId(practitionerId)` (stripping prefixes `dr`, `doctor`, `doc` and non-alphanumerics).
* **Rationale**: Eliminates fragile case-sensitive and slug-formatting mismatches between ERPNext doc names and UI/URL query parameters without requiring destructive database schema changes.

### 2. Service Filtering in Booking UI (`allowed_service_ids` & `is_available`)
* **Context**: `QuickBookingForm.tsx` and `QuickAppointmentDialog.tsx` currently read `practitionerServices[practitionerId]`, which comes from `defaults.practitionerServices` (an obsolete empty dictionary `{}`).
* **Decision**:
  - Replace the reference to `defaults.practitionerServices` with `defaults.practitionerCustomizations`.
  - Resolve the active doctor's customization via `resolveDoctorCustomization`.
  - Compute allowed items:
    - If `customization.allowed_service_ids` contains items, only include catalog services matching those IDs (or item codes).
    - If `customization.allowed_service_ids` is empty, include all active catalog services.
    - Exclude any service where `customization.service_overrides[serviceId]?.is_available === false`.
  - When the doctor changes in the select dropdown, verify if `selectedCatalogItemId` is still allowed; if not, auto-select the first valid allowed service.
* **Rationale**: Adheres to the business rule configured in `/admin/catalog/practitioners` where an admin restricts which services each doctor conducts.

### 3. Dynamic Price & Duration Overrides on Service Cards
* **Context**: `QuickBookingForm` renders `item.standard_rate_egp` and `item.duration_minutes` directly on the card elements.
* **Decision**:
  - Derive `effectiveRate = override?.custom_rate_egp ?? item.standard_rate_egp`.
  - Derive `effectiveDuration = override?.custom_duration_minutes ?? item.duration_minutes`.
  - Display `effectiveRate` and `effectiveDuration` on the card with a badge indicating "تخصيص الطبيب" when customized.
  - Calculate `totalDurationMinutes` and `totalGrossFee` using each line's effective duration and rate.
  - Pass `requiredDurationMinutes={totalDurationMinutes}` to `ReceptionSlotGrid`.
* **Rationale**: Gives reception immediate visibility into doctor-specific rates and session times, and generates slots matching the actual duration needed.

### 4. Server Slot Availability Duration Resolution (`getAvailableSlots`)
* **Context**: `get-available-slots.action.ts` tries to call `getPractitionerOverrides()`, which queries Frappe for `Healthcare Practitioner Item Override` (an uninstalled/non-existent table). The call catches and throws, resulting in no override and falling back to base item duration (e.g. 30 min instead of 15 min).
* **Decision**:
  - In `getAvailableSlots`:
    1. Read `getDoctorCustomizationsFromCache()`.
    2. Resolve the practitioner's customization via `resolveDoctorCustomization`.
    3. Check `override = doctorCustomization?.service_overrides?.[catalogItemId]`.
    4. If `override?.custom_duration_minutes !== undefined`, use it directly as `durationMinutes`.
    5. Retain `doctorCustomization?.buffer_minutes` for slot spacing.
* **Rationale**: Eliminates the broken ERPNext call and unifies slot duration resolution with the centralized catalog cache.

### 5. Server Booking Snapshot Verification (`bookAppointment`)
* **Context**: `bookAppointment` in `book-appointment.action.ts` already generates `MultiServicePriceSnapshot`, but it looked up `customizations[input.practitionerId]` directly without normalized fallback, and only checked `line.service_id`.
* **Decision**:
  - Update `bookAppointment` to use `resolveDoctorCustomization(customizations, input.practitionerId)`.
  - Check `doctorCustomization?.service_overrides?.[line.service_id] || doctorCustomization?.service_overrides?.[service.id] || doctorCustomization?.service_overrides?.[service.item_code]`.
* **Rationale**: Guarantees that whether services are passed by ID or Item Code, the override is matched and frozen in the audit snapshot.
