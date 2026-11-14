# Data Model: Accurate Appointment Duration Persistence & Slot Availability

**Feature**: `058-appointment-duration-persistence`  
**Date**: 2026-11-12

---

## 1. ERPNext External Entities & Non-Destructive Extensions

### 1.1 `Patient Appointment` Custom Fields (`Custom Field` records)

Added non-destructively via `scripts/erpnext-finance/06-setup-appointment-duration-support.js`:

| Field Name (`fieldname`) | Field Type | Label | Insert After | Validation / Constraints | Purpose |
|---|---|---|---|---|---|
| `custom_duration_minutes` | `Int` | `Resolved Duration (Minutes)` | `duration` | Must be `>= 0`; equals resolved effective booking duration in minutes (`> 0` for schedulable slots) | Authoritative persisted booking duration unaffected by core `fetch_from` defaults |
| `custom_catalog_item_id` | `Data` | `Catalog Service Code` | `billing_item` | Max length `140`; matches primary selected catalog `item_code` / `service_id` | Traceability when `billing_item` differs or for non-billable/package items |
| `custom_price_snapshot` | `Long Text` | `Multi-Service Price & Duration Snapshot` | `custom_catalog_item_id` | Serialized JSON conforming to `MultiServicePriceSnapshotSchema` | Immutable per-line snapshot (`service_id`, `service_name`, `quantity`, `unit_duration_minutes`, `total_duration_minutes`, `unit_rate_egp`, `package_subscription_id`) |

**Unchanged Core Fields Used**:
- `appointment_type` (`Link -> Appointment Type`, `reqd: 1`, `set_only_once: 1`): Set at creation/reschedule to duration-matched `Appointment Type` so native `duration` (`fetch_from: appointment_type.default_duration`, `fetch_if_empty: 0`) and `appointment_end_datetime` match exact booked duration.
- `duration` (`Int`): Native ERPNext duration fetched from duration-matched `Appointment Type`.
- `appointment_datetime` / `appointment_end_datetime` (`Datetime`): Native ERPNext overlap bounds honored automatically by Healthcare Service Unit overlap validation (`overlap_appointments: 0`).

---

### 1.2 `Appointment Type` Standard Master Data Records

| Field | Value Rule | Constraints |
|---|---|---|
| `appointment_type` (`name`) | `baseType` (e.g. `"Nutrition Consultation"`) when `durationMinutes === baseDefaultDuration`, else `"${baseType} - ${durationMinutes}m"` (e.g., `"Nutrition Consultation - 15m"`, `"Nutrition Consultation - 10m"`, `"Nutrition Consultation - 25m"`) | Non-empty string, format configurable via `APPOINTMENTS_CONFIG.appointmentTypes` |
| `allow_booking_for` | Inherited from `baseType.allow_booking_for` (default `"Practitioner"`) | Enum `"Practitioner" \| "Department" \| "Service Unit"` |
| `default_duration` | Exact `durationMinutes` | Positive integer (`> 0`, `<= 480`) |

**Pre-seeded standard durations** (configurable in `APPOINTMENTS_CONFIG.appointmentTypes.preseededDurationsMinutes`): `[5, 10, 15, 20, 25, 30, 40, 45, 60, 90]`. Any unseen positive multi-service sum (e.g. `35`, `50`) is ensured idempotently at write time.

---

## 2. Application Domain Entities (Strict Zod / TypeScript)

### 2.1 `AppointmentDurationResolution` (`src/modules/appointments/domain/appointment-duration-snapshot.ts`)

Represents the result of resolving authoritative duration and display service label from a raw `Patient Appointment` record:

```ts
export const PersistedAppointmentDurationSourceSchema = z.enum([
  'custom_duration_field',
  'price_snapshot',
  'native_duration',
  'configured_default_fallback',
]);

export const ResolvedAppointmentMetadataSchema = z.object({
  durationMinutes: z.number().int().positive(),
  durationSource: PersistedAppointmentDurationSourceSchema,
  serviceName: z.string().min(1),
  primaryCatalogItemId: z.string().optional(),
  parsedSnapshot: MultiServicePriceSnapshotSchema.nullable(),
  hasLegacyDurationFallback: z.boolean(),
});
```

**State & Precedence Rules**:
1. **Duration Resolution**:
   - Priority 1: `rec.custom_duration_minutes` (`typeof v === 'number' && Number.isInteger(v) && v > 0`) -> source `'custom_duration_field'`.
   - Priority 2: Parsed `rec.custom_price_snapshot`:
     - Validate JSON with `MultiServicePriceSnapshotSchema.safeParse(...)`.
     - Check `snapshot.total_duration_minutes > 0` (else sum `snapshot.lines.reduce((acc, l) => acc + l.total_duration_minutes, 0)` if `> 0`) -> source `'price_snapshot'`.
   - Priority 3: `rec.duration` (`typeof v === 'number' && Number.isInteger(v) && v > 0`) -> source `'native_duration'`.
   - Priority 4: Only when the caller explicitly passes `allowLegacyNullFallback: true` (for historical pre-extension rows), fall back to `APPOINTMENTS_CONFIG.defaults.durationMinutes` -> source `'configured_default_fallback'` accompanied by a structured warning log (`hasLegacyDurationFallback = true`). Otherwise (`allowLegacyNullFallback: false`, default), throw `ServiceConfigurationError` so missing/zero durations fail loudly. Never fall back to live mutable `practitionerCustomizations`!
2. **Localized Service Name Resolution**:
   - Priority 1: Validated `parsedSnapshot.lines`:
     - Map each line via `(catalogNameMap.get(line.service_id) if line.service_name === line.service_id) ?? line.service_name`.
     - Deduplicate/preserve order and join multi-service titles with `' + '`.
   - Priority 2: `catalogNameMap.get(rec.custom_catalog_item_id || rec.billing_item || '')`.
   - Priority 3: Non-empty `rec.billing_item` -> `rec.appointment_type` -> `APPOINTMENTS_COPY.ar.fallbacks.defaultServiceLabel` (`'كشف عيادة'`).

---

### 2.2 Write-Verification Assertion Entity (`VerifyAppointmentPersistenceInput`)

```ts
export const PersistedAppointmentWriteCheckSchema = z.object({
  name: z.string().min(1),
  appointment_type: z.string().min(1),
  duration: z.number().int().nonnegative().optional().nullable(),
  custom_duration_minutes: z.number().int().nonnegative().optional().nullable(),
  custom_catalog_item_id: z.string().optional().nullable(),
  custom_price_snapshot: z.string().optional().nullable(),
  appointment_end_datetime: z.string().optional().nullable(),
});
```

**Post-Create Invariants (checked immediately on ERPNext `POST` response in `bookAppointment` and `rescheduleAppointment`, BEFORE Redis `INCR`, package quota deduction, notifications, or cancelling the source appointment on reschedule)**:
- `created.duration === expectedDurationMinutes`
- `created.custom_duration_minutes === expectedDurationMinutes`
- When snapshot string was sent: `typeof created.custom_price_snapshot === 'string' && created.custom_price_snapshot.length > 0`
- Failure triggers compensatory cleanup (`DELETE`, else `PUT { status: 'Cancelled' }`) + throws `AppointmentDurationPersistenceError`.

---

### 2.3 Updated Read & Return DTOs

| DTO / Interface | Location | Added / Corrected Fields |
|---|---|---|
| `BookedInterval` & `RangeBookedAppointment` | `src/modules/appointments/infrastructure/appointment.repo.ts` | Reads `custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`; `endMinutes = startMinutes + resolvedDuration`; `durationMinutes = resolvedDuration`; `serviceName = resolvedServiceLabel`; translates HTTP 417 missing custom field via shared `assertAppointmentSchemaError` |
| `TodayAppointmentItem` | `src/modules/admin/appointment-desk.ts` | Reads `custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`; `duration` set strictly via `resolvePersistedAppointmentDuration` (no live `serviceOverride` mutation); `serviceName` set via `resolveAppointmentServiceLabel` |
| `AppointmentDoc` & Portal Home Mapping | `src/lib/erpnext/types.ts`, `src/lib/erpnext/services.ts`, `src/app/page.tsx` | Fetches `practitioner`, `duration`, `custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`, `billing_item`, `appointment_type`; maps `practitionerId`, `itemId`, authoritative `durationMinutes`, and localized `serviceName`; surfaces missing-schema 417 via `assertAppointmentSchemaError` instead of swallowing |
| `AppointmentConfirmation` / `BookAppointmentResult` | `src/modules/appointments/application/book-appointment.action.ts` & `src/actions/admin.ts` (`receptionBookAppointmentAction`) | Returns authoritative `durationMinutes` (total resolved duration) and joined multi-service `serviceName` (`lines.map(...).join(' + ')`) |
| `RescheduleResult` | `src/modules/appointments/application/reschedule-appointment.action.ts` & `src/actions/admin.ts` (`receptionRescheduleAppointmentAction`) | Reads custom duration & snapshot from source appointment, returns `{ ..., durationMinutes, serviceName }` |
| `PublicBookingConfirmation` | `src/actions/public-booking.ts` | Populates `booking.durationMinutes = confirmation.durationMinutes` and `serviceName` from `bookAppointment` result |
| `PatientQuickCardData.currentAppointment` | `src/actions/admin.ts` | Uses `resolvePersistedAppointmentDuration` + `resolveAppointmentServiceLabel` instead of mutable `serviceOverride?.custom_duration_minutes` |
