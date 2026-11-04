# Feature Spec: Services, Bundled Packages, and Doctor Customizations (كتالوج الخدمات، الباقات المجمعة، وتخصيصات الأطباء)

**Feature ID**: 008  
**Status**: Planning  
**Branch**: `008-services-packages-customization`  
**Author**: Antigravity Pair Programmer  
**Date**: 2026-11-03  
**Parent Epic**: Clinical & Financial Catalog Hub (`/admin/catalog`)

---

## 1. Overview & Business Intent

In Nutrishift, medical and nutritional offerings have evolved from static visit labels into a flexible, multi-tier product system. This feature establishes a complete, production-grade management and booking engine comprising:
1. **Default Clinical & Auxiliary Services**: Individual offerings (consultations, follow-ups, InBody scans, nutritional formulations) with standard fees, currency conversion, and default durations (including full support for 0-minute auxiliary items).
2. **Composite Bundled Packages**: Multi-session treatment plans (e.g., 3-month Intensive Care: 1 initial consult + 5 follow-ups + 3 InBody scans) with bundled discounts, session quotas, and patient entitlement balances.
3. **Doctor Customizations & Preferences**: Fine-grained practitioner overrides specifying which services and packages each doctor offers, doctor-specific consultation rates, and custom session durations.
4. **Multi-Service Appointment Booking Engine**: Receptionists and patients can book multiple services in a single visit (e.g., Follow-up + InBody Scan). The appointment dynamically computes slot duration as the sum of selected service durations ($\sum \text{duration}$) and locks in an immutable price snapshot.

---

## 2. Problem Statement & Operational Gaps

1. **Disconnected & Primitive UI**: Currently, doctor service mapping in `/admin/settings` relies on a raw newline-separated textarea (`PractitionerServicesPanel.tsx`). Pricing overrides are in a rudimentary table without search, filtering, or package support.
2. **Flat Packages Without Composite Entitlements**: Packages currently exist as flat item codes in `subscriptionPackageItemCodes` without a structured definition of how many sessions of each service are included, preventing automated tracking and deduction of consumed visits.
3. **Single-Service Booking Limitation**: Appointments only link to a single `catalogItemId`. When a patient arrives for both a consultation and an InBody test, staff must create multiple separate appointments or manually add extra invoice lines.
4. **Calendar Rigidness**: Calendar slot generation only looks up a single item's duration, preventing multi-service dynamic expansion and rejecting 0-minute non-calendar billing add-ons.

---

## 3. Goals & Non-Goals

### Goals
- **Clean Architecture Domain**: Modular catalog structure in `src/modules/catalog/` with clear domain entities: `Service`, `Package`, `PackageItem`, `PractitionerCustomization`, and `AppointmentServiceLine`.
- **Nested Routes Over Query Tabs**: Distinct URLs for independent management:
  - `/admin/catalog/services`: Manage single services, rates, durations, and active statuses.
  - `/admin/catalog/packages`: Build composite packages, map included services and quantities, and set bundled pricing.
  - `/admin/catalog/practitioners`: Interactive matrix to configure doctor service availability, custom fees, and session durations.
- **Dynamic Multi-Service Booking**:
  - Primary service (doctor-dependent) + N add-on services (in-room or auxiliary).
  - Slot duration dynamically calculated: $\text{Total Duration} = \sum \text{Service Durations}$.
  - Support for `0 min` services (invoiced and tracked without extending doctor calendar time).
- **Package Balance & Session Consumption**:
  - When a package is purchased, create a patient entitlement ledger.
  - When an appointment is booked or checked in, deduct the corresponding service session count.
- **Immutable Booking Snapshot**: Every booking saves a frozen `PriceSnapshot` with item rates, doctor overrides, applied currency, and total duration.

### Non-Goals
- Inventory and physical product logistics (warehouse stock for protein powders, vitamins) — strictly clinical and dietetic services.
- Third-party lab integrations (e.g., direct HL7/FHIR lab equipment sync) — managed via standard document uploads.

---

## 4. User Scenarios & Acceptance Criteria

### User Scenario 1: Clinic Manager Configures Services & Composite Packages (Priority: P1)
* **Given** an admin in `/admin/catalog/services`,
* **When** they add or edit a service (e.g., "InBody 770 Scan", rate 150 EGP, duration 10 min, type `inbody_scan`),
* **Then** the service is instantly validated, cached, and available across all booking panels.
* **When** they navigate to `/admin/catalog/packages` and create "VIP 3-Month Transformation", selecting 1 New Visit + 6 Follow-ups + 4 InBody Scans with a 20% bundle discount,
* **Then** the package reflects total session quotas, base value, and discounted price.

### User Scenario 2: Doctor Preferences & Fee Customization (Priority: P1)
* **Given** a medical director configuring Doctor Mahmoud Mostafa in `/admin/catalog/practitioners`,
* **When** selecting services offered from an interactive tag picker,
* **And** entering a custom fee for "VIP Consultation" (800 EGP instead of 500 EGP) and custom duration (45 min instead of 30 min),
* **Then** the system saves the override in Redis and ERPNext, instantly applying it when patients or receptionists select Doctor Mahmoud.

### User Scenario 3: Receptionist Books Multi-Service Visit (Priority: P1)
* **Given** a receptionist booking an appointment for a patient with Dr. Nada Ahmed,
* **When** selecting "Follow-up Consultation" (20 min, 350 EGP) and adding "InBody Scan" (10 min, 150 EGP) and "Printed Meal Plan" (0 min, 100 EGP),
* **Then** the scheduling engine reserves a contiguous 30-minute block (20 min + 10 min + 0 min) on Dr. Nada's calendar,
* **And** creates a unified appointment with 3 item lines totaling 600 EGP, locking in an immutable `PriceSnapshot`.

### User Scenario 4: Issuing Packages and Redeeming Sessions (Priority: P2)
* **Given** a receptionist viewing a patient's card in `PatientQuickCardModal`,
* **When** clicking "إصدار باقة جديدة" (Issue New Package) and selecting "VIP 3-Month Transformation",
* **Then** the system calls `createPatientPackageEntitlementAction`, initializes quotas (1 New Visit, 5 Follow-ups, 3 InBody Scans) with 90-day expiry, and displays an active entitlement badge on the patient's card.
* **Given** a patient with an active "VIP 3-Month Transformation" package balance (Remaining: 4 Follow-ups, 3 InBody Scans),
* **When** reception books a multi-service visit including 1 Follow-up and 1 InBody Scan,
* **Then** the system recognizes the package entitlement, applies 0 EGP copay for the covered sessions, and decrements the balance to (3 Follow-ups, 2 InBody Scans).

---

## 5. Domain Rules & Specifications

### 5.1 Service Model
- `id`: Unique identifier (ERPNext Item Code).
- `item_name`: Arabic / English name.
- `service_type`: `consultation` | `follow_up` | `inbody_scan` | `package_session` | `auxiliary`.
- `standard_rate_egp`: Base clinic rate in EGP ($\ge 0$).
- `standard_rate_usd`: Auto-calculated or explicit USD rate.
- `duration_minutes`: Positive integer or `0` for auxiliary/non-calendar items.
- `is_active`: Boolean status.
- `requires_practitioner`: Boolean (true for doctor consultations, false for walk-in lab/InBody).

### 5.2 Package Model
- `id`: Unique package code (e.g., `PKG-WEIGHT-03M`).
- `package_name`: Display name.
- `validity_days`: Number of days from purchase before sessions expire (e.g., 90 days).
- `items`: List of `{ service_item_code, quantity, unit_duration_minutes }`.
- `pricing_mode`: `fixed` (explicit package price) or `discount_percentage` (calculated from sum of services).
- `package_rate_egp`: Final selling price.

### 5.3 Doctor Customization Model
- `practitioner_id`: Doctor identifier.
- `allowed_service_codes`: Array of service IDs the doctor is licensed and willing to perform.
- `allowed_package_codes`: Array of packages the doctor participates in.
- `service_overrides`: Map of `service_id` $\to$ `{ custom_rate_egp?, custom_duration_minutes?, is_available? }`.
- `package_overrides`: Map of `package_id` $\to$ `{ custom_rate_egp?, is_available? }`.

### 5.4 Multi-Service Duration & Snapshot Math
$$\text{Total Reserved Duration} = \sum_{s \in \text{SelectedServices}} \text{EffectiveDuration}(s, \text{Practitioner})$$
$$\text{Total Due Amount} = \sum_{s \in \text{SelectedServices}} \text{EffectiveRate}(s, \text{Practitioner}) - \text{PackageCoverage}$$

---

## 6. Architecture & Non-Negotiable Constraints

1. **Nested Routes Only**:
   - `/admin/catalog/services/page.tsx`
   - `/admin/catalog/packages/page.tsx`
   - `/admin/catalog/practitioners/page.tsx`
   - No query tabs (`?tab=services`) for these distinct business domains.
2. **Components vs Views**:
   - Reusable UI elements in `src/components/admin/catalog/` (cards, badges, modals).
   - Route screens in `src/app/admin/catalog/.../page.tsx`.
3. **Fail Loud**:
   - Throw typed errors if a service has no valid rate or invalid duration.
   - Never fallback silently to 0 or arbitrary numbers.
4. **Type Safety & Validation**:
   - Every contract and form submission validated with Zod schemas.
