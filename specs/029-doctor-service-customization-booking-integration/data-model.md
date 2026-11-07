# Phase 1 Data Model: Doctor Service Customization & Booking Integration

**Feature**: `029-doctor-service-customization-booking-integration`  
**Date**: 2026-11-06  
**Status**: Completed  

---

## 1. Domain Entities & Schemas

### 1.1 DoctorCustomization (Existing Schema in `src/modules/catalog/domain/catalog.types.ts`)

```typescript
export interface DoctorServiceOverride {
  custom_rate_egp?: number;
  custom_rate_usd?: number;
  custom_duration_minutes?: number;
  is_available: boolean;
}

export interface DoctorCustomization {
  practitioner_id: string;
  allowed_service_ids: string[]; // Empty = all services allowed
  allowed_package_ids: string[];
  service_overrides: Record<string, DoctorServiceOverride>;
  package_overrides: Record<string, { custom_rate_egp?: number; is_available: boolean }>;
  buffer_minutes: number;
}
```

### 1.2 EffectiveCatalogItem (UI Projection Entity)

Projection model used by `QuickBookingForm` and `QuickAppointmentDialog` to render services with doctor overrides applied:

```typescript
export interface EffectiveCatalogItem {
  id: string;
  item_code: string;
  item_name: string;
  item_group: string;
  description?: string;
  service_type: ServiceType;
  base_rate_egp: number;
  base_duration_minutes: number;
  effective_rate_egp: number;
  effective_rate_usd: number;
  effective_duration_minutes: number;
  is_active: boolean;
  is_available_for_doctor: boolean;
  has_rate_override: boolean;
  has_duration_override: boolean;
}
```

### 1.3 Resolver Contract

```typescript
/**
 * Resolves doctor customization by exact match or normalized identifier.
 */
export function resolveDoctorCustomization(
  customizations: Record<string, DoctorCustomization> | undefined,
  practitionerId: string
): DoctorCustomization | undefined;

/**
 * Transforms catalog items into effective items for a given practitioner customization.
 */
export function resolveEffectiveCatalogItems(
  items: CatalogItem[],
  customization?: DoctorCustomization
): EffectiveCatalogItem[];
```

---

## 2. Validation & Boundary Rules

1. **Duration Bounds**: `effective_duration_minutes` $\ge 0$. Auxiliary services may have `0` duration.
2. **Rate Bounds**: `effective_rate_egp` $\ge 0$.
3. **Availability**:
   - If `customization.allowed_service_ids.length > 0`, an item is available if `allowed_service_ids.includes(item.id) || allowed_service_ids.includes(item.item_code)`.
   - If `customization.service_overrides[item.id]?.is_available === false`, the item is unavailable regardless of allowed list.
4. **Normalized Practitioner Identifier**:
   - Strips whitespace, punctuation, and leading doctor honorifics (`dr`, `doc`, `doctor`).
   - Case-insensitive comparison ensures `dr-mahmoud-mostafa` matches `Mahmoud Mostafa`.
