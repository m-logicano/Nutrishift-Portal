# Contract: Appointment Duration Persistence & Slot Availability

**Feature**: `058-appointment-duration-persistence`  
**Date**: 2026-11-12

---

## 1. Domain Contract: `appointment-duration-snapshot.ts`

```ts
export interface AppointmentDurationSourceRecord {
  duration?: number | null;
  custom_duration_minutes?: number | null;
  custom_catalog_item_id?: string | null;
  custom_price_snapshot?: string | null;
  billing_item?: string | null;
  appointment_type?: string | null;
}

export function resolvePersistedAppointmentDuration(
  record: AppointmentDurationSourceRecord,
  options?: {
    fallbackDurationMinutes?: number;
    appointmentId?: string;
    allowLegacyNullFallback?: boolean;
  }
): {
  durationMinutes: number;
  source: 'custom_duration_field' | 'price_snapshot' | 'native_duration' | 'configured_default_fallback';
  parsedSnapshot: MultiServicePriceSnapshot | null;
  hasLegacyDurationFallback: boolean;
};

export function resolveAppointmentServiceLabel(
  record: AppointmentDurationSourceRecord,
  options?: {
    parsedSnapshot?: MultiServicePriceSnapshot | null;
    catalogNameByCode?: ReadonlyMap<string, string>;
    fallbackLabel?: string;
  }
): string;
```

### Contract Guarantees
- Pure, deterministic, side-effect free (warning log only on legacy rows when `allowLegacyNullFallback: true` triggers fallback; otherwise throws `ServiceConfigurationError` when all 3 duration sources are absent or `<= 0`).
- Never consults mutable doctor catalog overrides (`practitionerCustomizations`).
- Safely parses malformed JSON in `custom_price_snapshot` without crashing read lists (logs parse error and continues down deterministic precedence).
- Default `fallbackLabel` reads `APPOINTMENTS_COPY.ar.fallbacks.defaultServiceLabel` from `src/copy/appointments.ts`.

---

## 2. Infrastructure Contract: `appointment-type.repo.ts`

```ts
export interface EnsureAppointmentTypeResult {
  appointmentTypeName: string;
  defaultDuration: number;
  created: boolean;
}

export function buildDurationAppointmentTypeName(
  baseType: string,
  durationMinutes: number
): string;

export async function ensureDurationAppointmentType(
  baseAppointmentType: string,
  durationMinutes: number
): Promise<EnsureAppointmentTypeResult>;
```

### Contract Guarantees
- Validates `durationMinutes` is a finite positive integer (`>= 1` and `<= APPOINTMENTS_CONFIG.appointmentTypes.maxDurationMinutes`, e.g. `480`); throws `ServiceConfigurationError` otherwise.
- Checks Redis cache first (`clinic:appointment-types:resolved:{base}:{duration}`, TTL from `APPOINTMENTS_CONFIG.appointmentTypes.cacheTtlSeconds`).
- If base type's `default_duration === durationMinutes`, returns base type without creating duplicate records.
- If scoped type `${baseType} - ${durationMinutes}m` exists with mismatching `default_duration`, throws `ConfigurationError` (Fail Loud — no silent overwrite of customized vendor master data).
- On 404, creates standard ERPNext `Appointment Type` (`allow_booking_for` inherited from base type or `'Practitioner'`, `default_duration: durationMinutes`); handles concurrent duplicate-insert conflicts by re-fetching and verifying exact `default_duration`.

---

## 3. Application Write & Fail-Loud Verification Contract

### `bookAppointment` & `rescheduleAppointment` Payload Requirements
- Pre-write guard: `bookAppointment` MUST reject schedulable bookings whose resolved `durationMinutes < 1` with `ServiceConfigurationError` prior to ERPNext `POST` (`0`-minute ancillary items are only valid when combined with a `>= 1`-minute primary service).
When sending `POST /api/resource/Patient Appointment`:
- MUST pass `appointment_type: resolvedType.appointmentTypeName` (whose `default_duration === durationMinutes`)
- MUST pass `duration: durationMinutes`
- MUST pass `custom_duration_minutes: durationMinutes`
- MUST pass `custom_catalog_item_id: primaryLine.service_id`
- MUST pass `custom_price_snapshot: JSON.stringify(snapshot)` (preserved verbatim on reschedule when source has snapshot)

### Post-Create Response Assertion & Rollback
Immediately on `POST` response `created` (**before** Redis `INCR`, package quota deduction, notifications, queue recalc, or source cancellation during reschedule):
1. If `created.duration !== durationMinutes || created.custom_duration_minutes !== durationMinutes` (or snapshot dropped when sent):
   - Attempt cleanup: `DELETE /api/resource/Patient Appointment/${created.name}`; if DELETE rejected (`403`/`417`/`409`), attempt `PUT` `{ status: 'Cancelled' }`.
   - Throw `AppointmentDurationPersistenceError` containing `{ appointmentId: created.name, expectedDuration: durationMinutes, actualNativeDuration: created.duration, actualCustomDuration: created.custom_duration_minutes, rollbackSucceeded, remediationHint }`.
2. Return authoritative `{ ..., durationMinutes, serviceName }` to server actions (with `serviceName` joining multi-service line labels via `' + '`).

### Shared Schema Guard Helper
- `assertAppointmentSchemaError(error)` (`src/lib/erpnext/appointment-schema-guard.ts`): translates ERPNext HTTP `417` missing custom-field responses (`custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`) into actionable `ConfigurationError` across repositories, admin desk, actions, and portal services.

---

## 4. Server Action & Portal Return Shapes

- `getPatientAppointments(patientId)` & `src/app/page.tsx`:
  Queries `practitioner`, `duration`, `custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`, `billing_item`, `appointment_type`; maps `practitionerId`, `itemId`, authoritative `durationMinutes`, and localized `serviceName` via domain snapshot resolvers; propagates `ConfigurationError` via `assertAppointmentSchemaError`.
- `receptionBookAppointmentAction`:
  `{ success: true, appointmentId, queueToken, scheduledTime, durationMinutes, serviceName, financial, assessmentDispatchStatus? }`
- `receptionRescheduleAppointmentAction`:
  `{ success: true, newAppointmentId, bookingSequenceNumber, newDate, newSlotStartTime, durationMinutes, serviceName }`
- `submitPublicBookingAction`:
  `{ success: true, booking: { appointmentId, patientId, practitionerName, appointmentDate, slotStartTime, durationMinutes, serviceName, feeEgp, feeUsd, currency, googleMeetLink, queueToken, assessmentUrl, assessmentDispatchStatus } }`
- `getAvailableSlots` / `getPractitionerDayStatus`:
  Every slot conflict (`SlotConflictItem`) and range summary (`RangeBookedAppointment`) reflects authoritative persisted `durationMinutes`, accurate `endTime`/`endTime12h`, and friendly localized `serviceName`.

---

## 5. ERPNext Setup Script & Schema Verification Contract

CLI: `scripts/erpnext-finance/06-setup-appointment-duration-support.js`
- Default (no flags): **Dry Run** — prints planned `Custom Field` and `Appointment Type` actions + current live status without mutating ERPNext.
- `--verify`: **Strict Read-Only Check** — exits non-zero (`exit 1`) if any of the 3 `Patient Appointment` `Custom Field`s (`custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`) or base/preset `Appointment Type` records (`10m`, `15m`, `20m`, `30m`, etc.) are missing or have mismatched `fieldtype` / `default_duration`.
- `--execute`: **Idempotent Provisioning + Verification** — creates missing `Custom Field`s and standard `Appointment Type` duration records (updating `default_duration` only on our managed `${baseType} - ${N}m` presets if desired or asserting match), then runs strict `--verify` and confirms exit `0`.
