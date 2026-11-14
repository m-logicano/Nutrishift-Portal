# Quickstart: Appointment Duration Persistence Provisioning & Verification

**Feature**: `058-appointment-duration-persistence`

## 1. Prerequisites

- Valid `.env.local` (or `.env`) containing `ERPNEXT_URL`, `ERPNEXT_ADMIN_API_KEY`, `ERPNEXT_ADMIN_API_SECRET`, and `REDIS_URL`.
- Dependencies installed via `pnpm install`.

## 2. Preview Schema & Master-Data Plan (Dry Run)

```bash
node scripts/erpnext-finance/06-setup-appointment-duration-support.js
```

Expected output lists:
- `Patient Appointment` custom fields to check/create:
  - `custom_duration_minutes` (`Int`)
  - `custom_catalog_item_id` (`Data`)
  - `custom_price_snapshot` (`Long Text`)
- Standard `Appointment Type` duration variants (`Nutrition Consultation - 5m`, `10m`, `15m`, `20m`, `25m`, `30m`, `40m`, `45m`, `60m`, `90m`).

## 3. Apply Non-Destructive Provisioning & Verify

```bash
node scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute
```

Or check readiness without mutating ERPNext:

```bash
node scripts/erpnext-finance/06-setup-appointment-duration-support.js --verify
```

All master bootstrap deployments also include this step via:

```bash
node scripts/erpnext-finance/setup-all.js --execute
```

## 4. End-to-End Verification Flow (15-Minute Adjacent Slot Scenario)

1. Ensure practitioner `Mahmoud Mostafa` has `new_visit` configured with `custom_duration_minutes: 15`, `buffer_minutes: 0`, and shift window covering `01:00–05:00` (with any pre-fix `2026-11-12` legacy 30-min test records removed/cancelled if re-testing `1:45` & `2:00` on `2026-11-12`).
2. Open Quick Appointment modal in Admin Reception (`http://localhost:3001/admin/appointments`) -> select `د. محمود مصطفى` -> select `كشف جديد` (`15 دقيقة`) -> book `1:45 ص`.
3. Verify ERPNext `Patient Appointment` response/document:
   - `appointment_type = "Nutrition Consultation - 15m"`
   - `duration = 15`
   - `custom_duration_minutes = 15`
   - `appointment_end_datetime` ends at `02:00:00`
   - `custom_catalog_item_id = "new_visit"`
   - `custom_price_snapshot` contains localized `كشف جديد` and `total_duration_minutes: 15`
4. Re-open slot availability for that date:
   - `1:45 ص` shows occupied (`1:45 ص – 2:00 ص`) and conflict popover shows `كشف جديد (15 دقيقة)` (no raw `new_visit`, no `30 دقيقة`).
   - `2:00 ص` shows green / `available` (`canAccommodate: true`).
5. Book `2:00 ص` for another patient and verify both portal and ERPNext accept the booking without `OverlapError`.
6. Reschedule the `1:45 ص` appointment to `2:15 ص` and verify the newly created appointment keeps `15` min (`2:15 ص – 2:30 ص`), `appointment_type = "Nutrition Consultation - 15m"`, and full snapshot.

## 5. Verification Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
