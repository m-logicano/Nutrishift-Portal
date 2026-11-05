# Quickstart & Verification: Dynamic Clinic Appointment Settings

## Scenarios to Verify

### Scenario 1: Config Derivation & Verification
1. Import `APPOINTMENTS_CONFIG` from `@/config/appointments` and `QUEUE_CONFIG` from `@/config/queue`.
2. Verify that `APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize` is 100 and configurable.
3. Verify that `QUEUE_CONFIG.redisTtl.slotHoldSeconds` is 90 and `sorting.unrankedTieBreakerIndex` is 9999.

### Scenario 2: Dynamic Duration & Currency Fallback
1. Trigger appointment list mapping when `duration` is null.
2. Confirm that it falls back to `clinicDefaults.defaultAppointmentDurationMinutes` or `APPOINTMENTS_CONFIG.defaults.durationMinutes` (never hardcoded 30).
3. Confirm that missing practitioner names fall back to `APPOINTMENTS_CONFIG.fallbacks.practitionerNameAr`.

### Scenario 3: Fail-Loud Error Surfacing on Query Failure
1. Simulate an ERPNext query failure in `getAppointmentsList`.
2. Confirm that `getAppointmentsList` throws an error with context.
3. Confirm that `getAppointmentsListAction` returns `{ success: false, error: ... }` and does not silently return an empty array `[]`.
