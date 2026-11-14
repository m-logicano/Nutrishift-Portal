# Research & Architectural Decisions: Accurate Appointment Duration Persistence & Slot Availability

**Feature**: `058-appointment-duration-persistence`  
**Date**: 2026-11-12  
**Status**: Complete

## 1. Empirical Root Cause Analysis (Live ERPNext & Portal Audit)

Live inspection of `https://erpn.nutri-shift.com`, Redis `audit:log` + clinic defaults, and portal source code established the complete end-to-end defect chain observed on `2026-11-12`:

1. **Portal write side calculates duration accurately, then ERPNext silently overwrites it**:
   - `bookAppointment()` in `src/modules/appointments/application/book-appointment.action.ts` resolves practitioner overrides (e.g., `new_visit` = `15` min, `1st_revisit` = `10` min for practitioner `Mahmoud Mostafa`) via `resolveMultiServiceDuration`, logs the correct duration to Redis `audit:log`, and sends `POST /api/resource/Patient Appointment` with:
     - `duration: 15`
     - `custom_duration_minutes: 15`
     - `appointment_type: "Nutrition Consultation"`
     - `billing_item: "new_visit"`
     - `custom_price_snapshot: JSON.stringify(multiServiceSnapshot)`
   - Live `DocType/Patient Appointment` metadata reveals:
     - `appointment_type` (`Link` to `Appointment Type`): `reqd: 1`, `set_only_once: 1`
     - `duration` (`Int`): `fetch_from: "appointment_type.default_duration"`, **`fetch_if_empty: 0`**, `set_only_once: 1`
     - Live `Appointment Type` currently contains only `"Nutrition Consultation"` with `default_duration: 30` and `allow_booking_for: "Practitioner"`.
   - Because `fetch_if_empty` is `0`, Frappe's server-side document insert overwrites `duration: 15 -> 30` from `"Nutrition Consultation".default_duration` and sets `appointment_end_datetime = appointment_datetime + 30 min` (e.g., `HLC-APP-2026-00041` at `01:45:00` ended up with `duration: 30`, `appointment_end_datetime: 2026-11-12 02:15:00`).

2. **Expected `custom_*` snapshot fields were never provisioned in ERPNext**:
   - Live `Custom Field` records on `Patient Appointment` include only the 12 financial, check-in, confirmation, and exam-timing fields created by `scripts/erpnext-finance/04-create-appointment-custom-fields.js` and `05-create-clinical-status-custom-field.js`.
   - Neither `custom_duration_minutes`, `custom_catalog_item_id`, nor `custom_price_snapshot` exists in ERPNext (despite `project-docs/erpnext-fixtures/patient-appointment-custom-fields.json` documenting the last two and portal code already posting/reading all three). ERPNext silently strips unprovisioned fields on `POST`, and returns HTTP 417 (`Field not permitted in query`) if queried explicitly in `GET ?fields=[...]`.

3. **ERPNext Room Overlap Guard amplifies the native `duration` bug**:
   - Live `Healthcare Service Unit` (`"Clinic Room 1 - Clinical Nutrition - NS"`) has `overlap_appointments: 0` and `allow_appointments: 1`.
   - When `HLC-APP-2026-00041` (`01:45`) stores native `appointment_end_datetime = 02:15:00`, ERPNext's backend `validate_overlaps` prevents booking a second patient at `02:00` because ERPNext itself believes `01:45–02:15` is occupied.

4. **Portal Read, Reschedule, Confirmation, and Label Paths are inconsistent**:
   - `src/modules/appointments/infrastructure/appointment.repo.ts` (`getBookedIntervals` & `getRangeBookedAppointments`) reads strictly native `rec.duration` (ignoring custom snapshot data) and sets `serviceName: rec.billing_item || rec.appointment_type || 'كشف عيادة'`, causing the conflict popover to show raw `new_visit (30 دقيقة)` and blocking `2:00`.
   - `src/modules/appointments/application/reschedule-appointment.action.ts` reads `oldAppointment.duration` (`30`), never passes `custom_duration_minutes` or a duration-matched `appointment_type`, and silently fails to preserve custom snapshots when custom fields are unprovisioned.
   - `src/modules/admin/appointment-desk.ts` and `src/actions/admin.ts` (`getPatientQuickCardDataAction`) mask ERPNext's 30-min bug via `serviceOverride?.custom_duration_minutes ?? rec.duration`, which diverges from slot availability and dangerously allows future catalog edits to mutate historical appointment durations.
   - `src/actions/public-booking.ts` (line 233) computes `const durationMinutes = service?.duration_minutes || 30;` without practitioner override when assembling the confirmation DTO, and `receptionBookAppointmentAction` in `src/actions/admin.ts` does not return authoritative `durationMinutes`.

---

## 2. Architecture Options Evaluated & Decisions

### Decision 1: How to prevent ERPNext from overwriting `duration` & `appointment_end_datetime` without violating Constitution Principle IV

| Candidate | Mechanism | Evaluates Against Spec & Constitution | Decision |
|---|---|---|---|
| **Option A: Property Setter on `Patient Appointment.duration`** | Create `Property Setter` changing `fetch_if_empty` from `0` to `1` (or clearing `fetch_from`). | Directly violates Constitution Principle IV (*"Never mutate vendor core schemas, core DocType select options, or monkey-patch framework enums via property setters"*). Also fragile across `healthcare` app migrations (`bench migrate` resets). | **Rejected** |
| **Option B: Custom Fields Only (`custom_duration_minutes`) while still posting `appointment_type: "Nutrition Consultation"`** | Provision `custom_duration_minutes` + `custom_price_snapshot` and prefer them on portal reads. | Fails FR-002 & SC-002! Native `Patient Appointment.duration` remains `30` and `appointment_end_datetime` remains `02:15:00`. Because `Clinic Room 1` has `overlap_appointments: 0`, ERPNext rejects booking `02:00` via `POST` with an `OverlapError` even if Portal UI displays `02:00` as green! ERPNext Desk Calendar also stays wrong (`30m`). | **Rejected** |
| **Option C: Duration-Matched Standard `Appointment Type` Master Data + `custom_*` Custom Fields** | 1. Keep `Patient Appointment` core schema untouched. Resolve/create standard `Appointment Type` master data `${baseType} - ${duration}m` (e.g., `"Nutrition Consultation - 15m"` with `default_duration: 15`, `allow_booking_for: "Practitioner"`), reusing base `"Nutrition Consultation"` when `duration === 30`.<br>2. Provision `custom_duration_minutes` (`Int`), `custom_catalog_item_id` (`Data`), `custom_price_snapshot` (`Long Text`) as standard `custom_*` Custom Fields. | 100% Constitution Principle IV compliant (`Appointment Type` is standard Healthcare master data; `custom_*` fields are standard vendor extension points). Fixes native `duration` AND `appointment_end_datetime` at insert time so ERPNext overlap validation permits `02:00` after `01:45` (`15m`). Preserves multi-service snapshots and catches drift with fail-loud post-create assertions. | **Chosen** |

**Operational Note on Runtime Dynamic `Appointment Type` Creation**:
- Common clinical durations (`5, 10, 15, 20, 25, 30, 40, 45, 60, 90` minutes) are pre-seeded idempotently by `scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute`.
- For bespoke durations or multi-service combinations (e.g., `35m` or `50m`), `ensureDurationAppointmentType(baseType, durationMinutes)` in `src/modules/appointments/infrastructure/appointment-type.repo.ts`:
  1. Checks Redis cache (`clinic:appointment-types:resolved:${baseType}:${durationMinutes}`).
  2. Queries base `Appointment Type` (`/api/resource/Appointment Type/${baseType}`); if its `default_duration === durationMinutes`, returns `baseType`.
  3. Checks `/api/resource/Appointment Type/${baseType} - ${durationMinutes}m`; if present, verifies `default_duration === durationMinutes` (throws `ConfigurationError` on mismatch rather than silently overwriting admin master data).
  4. On 404, acquires short Redis mutex or handles Frappe duplicate-insert collision (`409` / re-fetch) and `POST`s `{ appointment_type: candidateName, allow_booking_for: base.allow_booking_for || 'Practitioner', default_duration: durationMinutes }`.

---

### Decision 2: Fail-Loud Schema Verification & Post-Create Rollback Guard

- **Why needed**: Previously, missing `Custom Field`s in ERPNext caused `POST /api/resource/Patient Appointment` to silently drop `custom_duration_minutes` and `custom_price_snapshot` while returning HTTP 200.
- **Chosen approach**:
  1. Querying `custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot` directly in `appointment.repo.ts`, `appointment-desk.ts`, and `reschedule-appointment.action.ts` surfaces unprovisioned schema errors immediately (`ERPNextApiError` translated into actionable `ConfigurationError` pointing to `scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute`).
  2. Immediately after `POST /api/resource/Patient Appointment` in `bookAppointment` and `rescheduleAppointment`, parse `{ name, appointment_type, duration, custom_duration_minutes, custom_price_snapshot, appointment_end_datetime }` from ERPNext's `POST` response.
  3. Verify `created.duration === durationMinutes` and `created.custom_duration_minutes === durationMinutes` (and if `multiServiceSnapshot` was sent, `Boolean(created.custom_price_snapshot)`).
  4. If mismatch occurs, attempt compensatory cleanup (`DELETE /api/resource/Patient Appointment/${created.name}`, falling back to `PUT { status: 'Cancelled' }` if already linked/non-deletable) and throw typed `AppointmentDurationPersistenceError` (`src/lib/errors.ts`) with full diagnostic details and cleanup status so no unverified 30-min phantom block masquerades as valid.

---

### Decision 3: Single Authoritative Read Precedence & Friendly Label Domain Helper

- **Chosen location**: Pure domain module `src/modules/appointments/domain/appointment-duration-snapshot.ts` consumed uniformly by:
  - `src/modules/appointments/infrastructure/appointment.repo.ts` (`getBookedIntervals` & `getRangeBookedAppointments`)
  - `src/modules/admin/appointment-desk.ts` (`getTodayAppointments`)
  - `src/modules/appointments/application/reschedule-appointment.action.ts`
  - `src/actions/admin.ts` (`getPatientQuickCardDataAction`)
- **Duration Precedence**:
  1. `rec.custom_duration_minutes` (when positive finite integer)
  2. Validated `MultiServicePriceSnapshotSchema` (`rec.custom_price_snapshot`) `.total_duration_minutes` (when positive; note if an auxiliary-only booking intentionally has 0 min, `custom_duration_minutes` handles it explicitly—appointments with `custom_duration_minutes` or snapshot `> 0` win; legacy records without custom fields drop to #3)
  3. Native persisted `rec.duration` (when positive)
  4. Configured default (`APPOINTMENTS_CONFIG.defaults.durationMinutes` = 30) ONLY when record lacks persisted duration metadata (with structured warning log indicating legacy incomplete record, never overriding with live mutable `serviceOverride?.custom_duration_minutes`).
- **Friendly Service Label Precedence** (`resolveAppointmentServiceLabel`):
  1. Parsed `custom_price_snapshot.lines`:
     - Single line: localized name (enrich with `catalogNameMap.get(line.service_id)` only if `line.service_name === line.service_id` or raw code; otherwise use snapshot's captured `line.service_name` directly so historical service titles are preserved).
     - Multiple lines: `lines.map(resolveLineName).filter(Boolean).join(' + ')`.
  2. Catalog lookup via `rec.custom_catalog_item_id || rec.billing_item` -> `catalogNameMap.get(code)` (loaded via cached `getCatalogItems()` so `'new_visit'` resolves to `'كشف جديد'`).
  3. Non-empty `rec.billing_item`, then `rec.appointment_type`, then `APPOINTMENTS_CONFIG.fallbacks.defaultServiceNameAr` (`'كشف عيادة'`).

---

### Decision 4: Scope Boundary Regarding `Item.custom_duration_minutes` & Historical Test Records

- **Note on `Item` DocType**: Live inspection showed `Item` in ERPNext lacks a `custom_duration_minutes` `Custom Field`; catalog durations currently operate via Redis (`RedisCatalogRepo` / `ClinicDefaults.practitionerCustomizations` / `CLINICAL_SERVICE_DURATIONS`). Modifying `Item` schema is outside `058`'s scope and not required for appointment duration persistence, though operators should be aware `erpnext-catalog.gateway.ts` should not fail `058` verification.
- **Note on Historical Pre-Fix Appointments**: Existing appointments created prior to provisioning `06` (including test appointments `HLC-APP-2026-00041` and `HLC-APP-2026-00042` on `2026-11-12` which have `duration: 30` and null custom fields) retain their DB `duration` (`30`) deterministically once live catalog fallback is removed from `appointment-desk.ts`. `quickstart.md` documents cancelling/rebooking pre-fix `2026-11-12` test appointments (or running an explicit one-time opt-in repair check) after running `06-setup-appointment-duration-support.js --execute`.

---

## 3. Clarification Outcomes

No open `[NEEDS CLARIFICATION]` blockers remain:
- **Extension mechanism**: Constitution Principle IV mandates standard `Appointment Type` master data + `custom_*` Custom Fields (no core `Property Setter`).
- **Historical consistency rule**: Mutable live catalog overrides (`serviceOverride?.custom_duration_minutes`) are removed from read paths so persisted appointment snapshots are authoritative everywhere.
- **Service naming source**: `custom_price_snapshot` localized `service_name` + catalog lookup resolves `'كشف جديد'` / multi-service titles cleanly across conflict popovers and lists.
