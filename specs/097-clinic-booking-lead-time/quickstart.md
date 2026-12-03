# Quickstart Validation Guide: Clinic-Configurable Booking Lead Time Settings

**Feature**: `097-clinic-booking-lead-time` | **Date**: 2026-11-29

## Prerequisites

1. Local development environment running (`pnpm dev`) with Redis and ERPNext accessible, or unit test runner (`pnpm vitest`).
2. Admin user session for UI verification on `/admin/settings/booking-policies` and `/admin/appointments?tab=booking`.

## Validation Scenarios

### Scenario 1: Automated Unit & Schema Tests
Run the targeted appointment lead-time and clinic settings test suites:
```bash
pnpm vitest run src/modules/appointments/application/__tests__/get-available-slots-lead-time.test.ts test/admin-settings-reorg.test.ts
```
**Expected outcome**:
- `BookingPoliciesSchema.parse({})` hydrates `leadTimeMinutesByChannel` to `{ staff: 0, patient_portal: 30, public: 30 }`.
- `BookingPoliciesSchema` rejects negative, non-integer, or `> 1440` values.
- `getAvailableSlots` uses `defaults.bookingPolicies.leadTimeMinutesByChannel[bookingChannel]` dynamically when overridden in `ClinicDefaults`.

### Scenario 2: Admin Configuration Persistence & Immediate Slot Update
1. Sign in as an `admin` user and navigate to `/admin/settings/booking-policies`.
2. Verify the three channel lead-time fields appear with defaults:
   - Staff / Reception: `0` min
   - Patient Portal: `30` min
   - Public Self-Booking: `30` min
3. Change `staff` to `15`, click **حفظ سياسات الحجز** (Save), and confirm the success banner appears.
4. Refresh `/admin/settings/booking-policies` and verify `15` persists (loaded from Redis `clinic:defaults` / ERPNext `Note`).
5. Revert `staff` back to `0` and save.
6. Open `/admin/appointments?tab=booking` within a doctor's active shift window and verify upcoming slots within 0–30 minutes appear immediately for reception while remaining buffered by `30` minutes on `/book`.

### Scenario 3: Full Project Quality Gate
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
**Expected outcome**: Zero lint errors, zero TypeScript errors, all feature and regression tests pass, and Next.js production build succeeds.
