# Technical Research & Architectural Decisions

**Feature**: Services, Bundled Packages, and Doctor Customizations (`008-services-packages-customization`)  
**Date**: 2026-11-03  

---

## 1. Storage Architecture for Composite Packages

### Context
Composite packages consist of a parent package item (e.g. `PKG-3M-VIP`) and child service items with quantities (e.g., 1 New Visit, 5 Follow-ups, 3 InBody Scans). We need a high-performance, fault-tolerant persistence model that integrates seamlessly with ERPNext without requiring heavy custom DocType migrations that break on standard Frappe upgrades.

### Decision
Use a **Hybrid Catalog Strategy**:
1. **ERPNext `Item` Records**: Every parent package and child service is registered as an active sales `Item` in ERPNext with standard item group, rate, and description. This ensures standard ERPNext billing and invoicing functions natively.
2. **ERPNext `Product Bundle` or JSON Metadata in `ClinicDefaults`**:
   - For package composition (child items + quantities + validity), we store a structured `catalogPackages` record inside `ClinicDefaults` (which is synced to Redis and persisted permanently in the ERPNext Note `nutrishift_clinic_defaults`).
   - If ERPNext has `Product Bundle` enabled, the sync engine can reflect child items there as well.
3. **Caching**: Reads are served directly from Redis (<1ms) and Next.js `unstable_cache` with tag `catalog-packages`.

### Rationale
- Zero custom schema migration risks on the remote ERPNext instance.
- Immediate, sub-millisecond retrieval during front-desk booking and online appointment lookups.
- Centralized revalidation through `revalidateTag('catalog')` and `revalidateTag('clinic-defaults')`.

### Alternatives Considered
- *Strict ERPNext Custom DocType*: Creating custom child doctypes in Frappe via REST requires administrator developer mode and can fail if the user's ERPNext instance lacks schema editing permissions.
- *Local SQLite / Postgres*: Violates the single-source-of-truth principle where ERPNext + Redis form the core clinic backend.

---

## 2. Multi-Service Appointment Booking & Duration Calculation

### Context
Currently, `BookingRequest` only accepts a single `catalogItemId`, and `resolveEffectiveDuration` computes duration for that single item. In practice, clinical visits frequently combine a doctor consultation (30 min) with an InBody scan (10 min) and an auxiliary 0-minute meal plan.

### Decision
Refactor `BookingRequest` to support a **Primary Service + Add-on Services** model:
```typescript
export interface BookingServiceLine {
  serviceId: string;
  quantity: number;
  durationMinutes: number; // resolved effective duration (including doctor override or 0m)
  appliedRateEgp: number; // resolved effective rate (including doctor override)
  isPrimary: boolean; // true for the primary clinical consult
}

export interface MultiServiceBookingRequest {
  practitionerId: string;
  patientEmail: string;
  services: BookingServiceLine[];
  appointmentDate: string; // 'YYYY-MM-DD'
  slotStartTime: string; // 'HH:mm'
  currency?: 'EGP' | 'USD';
  notes?: string;
  packageSubscriptionId?: string; // Optional: redeem from active package
}
```

**Slot Duration Calculation**:
$$\text{Total Duration} = \sum_{s \in \text{services}} (s.durationMinutes \times s.quantity)$$
- The slot finder verifies that a contiguous block of length `Total Duration` is available starting at `slotStartTime`.
- If an add-on service has `durationMinutes = 0`, it adds 0 to the calendar block, allowing billing and medical tracking without stretching the doctor's calendar.

### Rationale
- Completely preserves calendar integrity while enabling rich multi-service clinical encounters.
- Cleanly separates calendar-blocking services from non-calendar administrative/printed items.

---

## 3. Doctor Customization & Preference Matrix

### Context
In `ClinicDefaults`, doctor overrides were previously split across `practitionerServices` (an array of item codes) and `practitionerPricing` (a nested record of rates and durations). The UI was primitive (textarea for newline codes).

### Decision
Consolidate doctor configurations into a unified `PractitionerCustomization` schema within `ClinicDefaults`:
```typescript
export interface PractitionerCustomization {
  practitionerId: string;
  allowedServiceIds: string[]; // empty = all clinic services
  allowedPackageIds: string[]; // empty = all clinic packages
  serviceOverrides: Record<string, {
    customRateEgp?: number;
    customDurationMinutes?: number;
    isAvailable?: boolean;
  }>;
  packageOverrides: Record<string, {
    customRateEgp?: number;
    isAvailable?: boolean;
  }>;
}
```
In the UI, replace the textareas with an interactive, searchable multi-select tag picker and inline editable fee/duration cells.

### Rationale
- Eliminates manual typing errors (e.g. misspelled item codes in textareas).
- Single atomic save action updating Redis and ERPNext.

---

## 4. Nested Route Architecture & Navigation

### Context
The project rules strictly forbid in-page query tabs (`?tab=...`) for separate domain entities. Services, Packages, and Doctor Customizations represent distinct business domains.

### Decision
Structure catalog views under Next.js App Router nested routes:
- `/admin/catalog`: Hub dashboard showing catalog statistics (total services, active packages, doctor override counts).
- `/admin/catalog/services`: Reusable `ServicesLedgerView` with search, filter by service type (`consultation`, `follow_up`, `inbody_scan`, `auxiliary`), quick edit modal.
- `/admin/catalog/packages`: `PackagesLedgerView` and package builder modal/drawer.
- `/admin/catalog/practitioners`: `PractitionerCustomizationView` with doctor selector and customizable matrix.

### Rationale
- Fully compliant with Rule 8: Nested Routes Over Query Tabs for Independent Views.
- Each route can be independently bookmarked, deep-linked from finance/reception, and streamed via Server Components.
