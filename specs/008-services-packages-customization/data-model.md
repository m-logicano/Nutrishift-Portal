# Data Model: Services, Composite Packages, and Doctor Customizations

**Feature**: `008-services-packages-customization`  
**Status**: Design Complete  
**Date**: 2026-11-03  

---

## 1. Domain Entities & Relationships

```mermaid
erDiagram
    CatalogService ||--o{ CompositePackageItem : "bundled into"
    CompositePackage ||--|{ CompositePackageItem : "contains"
    Practitioner ||--o{ DoctorCustomization : "configures"
    DoctorCustomization }o--o{ CatalogService : "overrides fee/duration"
    DoctorCustomization }o--o{ CompositePackage : "overrides price"
    Patient ||--o{ PatientPackageEntitlement : "holds balance"
    CompositePackage ||--o{ PatientPackageEntitlement : "instantiates"
    Appointment ||--|{ AppointmentServiceLine : "comprises"
    CatalogService ||--o{ AppointmentServiceLine : "delivers"
    Appointment ||--|| MultiServicePriceSnapshot : "locks immutable rates"
```

---

## 2. Entity Schemas & Zod Definitions

### 2.1 `CatalogService`
Represents an individual clinical, diagnostic, or auxiliary offering.

```typescript
import { z } from 'zod';

export const ServiceTypeEnum = z.enum([
  'consultation',   // Primary doctor consultation (blocks schedule)
  'follow_up',      // Doctor follow-up visit (blocks schedule)
  'inbody_scan',    // Diagnostic body scan (may block 10-15m or 0m if pre-visit)
  'package_session',// Redeemable visit unit
  'auxiliary',      // 0-min administrative/diet-sheet item (billable, non-schedule-blocking)
]);

export type ServiceType = z.infer<typeof ServiceTypeEnum>;

export const CatalogServiceSchema = z.object({
  id: z.string().min(1, 'Item code is required'),
  item_code: z.string().min(1),
  item_name: z.string().min(1, 'Service name is required'),
  item_group: z.string().default('Services'),
  description: z.string().optional(),
  service_type: ServiceTypeEnum,
  standard_rate_egp: z.number().nonnegative(),
  standard_rate_usd: z.number().nonnegative().default(0),
  duration_minutes: z.number().int().min(0, 'Duration cannot be negative').default(30),
  is_active: z.boolean().default(true),
  requires_practitioner: z.boolean().default(true),
  is_billable: z.boolean().default(true),
});

export type CatalogService = z.infer<typeof CatalogServiceSchema>;
```

### 2.2 `CompositePackage` & `CompositePackageItem`
Represents a multi-session bundled program composed of discrete service quantities.

```typescript
export const CompositePackageItemSchema = z.object({
  service_id: z.string().min(1),
  service_name: z.string().min(1),
  quantity: z.number().int().positive('Quantity must be at least 1'),
  unit_duration_minutes: z.number().int().nonnegative().default(30),
});

export type CompositePackageItem = z.infer<typeof CompositePackageItemSchema>;

export const CompositePackageSchema = z.object({
  id: z.string().min(1, 'Package code is required'),
  package_name: z.string().min(1, 'Package title is required'),
  description: z.string().optional(),
  validity_days: z.number().int().positive().default(90),
  pricing_mode: z.enum(['fixed', 'discount_percentage']).default('fixed'),
  discount_percentage: z.number().min(0).max(100).optional(),
  package_rate_egp: z.number().nonnegative(),
  package_rate_usd: z.number().nonnegative().default(0),
  items: z.array(CompositePackageItemSchema).min(1, 'A package must contain at least one service'),
  is_active: z.boolean().default(true),
});

export type CompositePackage = z.infer<typeof CompositePackageSchema>;
```

### 2.3 `DoctorCustomization`
Doctor-specific overrides and preference boundaries.

```typescript
export const DoctorServiceOverrideSchema = z.object({
  custom_rate_egp: z.number().nonnegative().optional(),
  custom_rate_usd: z.number().nonnegative().optional(),
  custom_duration_minutes: z.number().int().nonnegative().optional(),
  is_available: z.boolean().default(true),
});

export const DoctorPackageOverrideSchema = z.object({
  custom_rate_egp: z.number().nonnegative().optional(),
  is_available: z.boolean().default(true),
});

export const DoctorCustomizationSchema = z.object({
  practitioner_id: z.string().min(1),
  allowed_service_ids: z.array(z.string()).default([]), // Empty array = all services offered
  allowed_package_ids: z.array(z.string()).default([]), // Empty array = all packages offered
  service_overrides: z.record(z.string(), DoctorServiceOverrideSchema).default({}),
  package_overrides: z.record(z.string(), DoctorPackageOverrideSchema).default({}),
});

export type DoctorCustomization = z.infer<typeof DoctorCustomizationSchema>;
```

### 2.4 Multi-Service Booking Lines & Snapshot

```typescript
export const AppointmentServiceLineSchema = z.object({
  service_id: z.string(),
  service_name: z.string(),
  quantity: z.number().int().positive().default(1),
  unit_rate_egp: z.number().nonnegative(),
  unit_duration_minutes: z.number().int().nonnegative(),
  total_duration_minutes: z.number().int().nonnegative(),
  is_primary: z.boolean().default(false),
});

export type AppointmentServiceLine = z.infer<typeof AppointmentServiceLineSchema>;

export const MultiServicePriceSnapshotSchema = z.object({
  snapshot_id: z.string(),
  practitioner_id: z.string(),
  appointment_date: z.string(),
  slot_start_time: z.string(),
  lines: z.array(AppointmentServiceLineSchema).min(1),
  total_duration_minutes: z.number().int().nonnegative(),
  total_amount_egp: z.number().nonnegative(),
  total_amount_usd: z.number().nonnegative(),
  has_practitioner_overrides: z.boolean(),
  package_subscription_id: z.string().optional(),
  snapshot_at: z.string(),
});

export type MultiServicePriceSnapshot = z.infer<typeof MultiServicePriceSnapshotSchema>;
```

### 2.5 `PatientPackageEntitlement`
Tracks active sessions purchased and remaining balances.

```typescript
export const PatientPackageEntitlementSchema = z.object({
  id: z.string(),
  patient_id: z.string(),
  package_id: z.string(),
  package_name: z.string(),
  purchased_at: z.string(),
  expires_at: z.string(),
  initial_quotas: z.record(z.string(), z.number().int().nonnegative()),
  remaining_quotas: z.record(z.string(), z.number().int().nonnegative()),
  status: z.enum(['active', 'exhausted', 'expired']),
});

export type PatientPackageEntitlement = z.infer<typeof PatientPackageEntitlementSchema>;
```

---

## 3. State Transitions & Invariants

### 3.1 Multi-Service Duration Summation
$$\text{Total Reserved Duration} = \sum_{i=1}^{n} (\text{Line}_i.\text{unit\_duration\_minutes} \times \text{Line}_i.\text{quantity})$$
- If $\text{Line}_k$ is an auxiliary service with $0 \text{ min}$, $\text{Line}_k.\text{total\_duration\_minutes} = 0$.
- The calendar reservation requires a contiguous block of length $\text{Total Reserved Duration}$.

### 3.2 Package Redemption Invariant
When booking an appointment using `package_subscription_id`:
1. Check that `status === 'active'` and `expires_at >= appointment_date`.
2. For each service line in the booking:
   - Ensure `remaining_quotas[service_id] >= quantity`.
   - Decrement `remaining_quotas[service_id] -= quantity`.
   - If all `remaining_quotas` reach 0, update `status = 'exhausted'`.
