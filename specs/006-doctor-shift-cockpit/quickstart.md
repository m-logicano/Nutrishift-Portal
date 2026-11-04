# Quickstart: Doctor's Shift Cockpit Validation Guide

**Feature**: 006 — Doctor's Shift Cockpit (شريط قيادة دوام الطبيب)
**Date**: 2026-11-02

---

## Prerequisites

### Code
```bash
pnpm vitest run          # All 265 existing tests must still pass
pnpm exec tsc --noEmit   # 0 new type errors introduced
```

### ERPNext (Manual — one-time by admin)
1. Open ERPNext Desk → `Patient Appointment` DocType → Customize Form
2. Add field `custom_confirmation_status`:
   - Type: Select
   - Options: `Unconfirmed` / `Confirmed` / `Declined`
   - Default: `Unconfirmed`
3. Save and reload ERPNext

### Ensure `custom_check_in_timestamp` already exists (from queue fix feature)

---

## Scenario 1: Pure Function Unit Test

**File**: `test/shift-metrics.test.ts`

**Run**:
```bash
pnpm vitest run test/shift-metrics.test.ts
```

**Expected outcomes**:
```
✓ returns zeros for empty appointments array
✓ counts only non-Cancelled as totalBooked
✓ counts Paid appointments as confirmed even when confirmationStatus is Unconfirmed
✓ counts Checked In + In Examination as inClinic
✓ remaining equals inClinic count
✓ estFinishTime is 'انتهى الدوام ✓' when remaining is 0
✓ estFinishTime is a valid HH:mm string when remaining > 0
✓ filters by practitionerId correctly
✓ practitionerId 'all' includes all practitioners
```

---

## Scenario 2: Auto-Lock — Dietitian Login

**Setup**:
- Log in as a user with `staffRole: 'dietitian'` whose `session.name` matches a `PractitionerConfig.id` in clinic defaults

**Navigate to**: `/admin/queue`

**Expected**:
- Practitioner dropdown is **hidden** (not rendered)
- Queue board shows only appointments for this dietitian
- Cockpit strip renders with their personal metrics

**Check in DOM (DevTools)**:
```javascript
// No dropdown should exist
document.querySelector('[data-testid="practitioner-dropdown"]') === null
// OR dropdown is disabled
```

---

## Scenario 3: Cockpit Strip Renders Correctly

**Setup**:
- Active day with at least:
  - 3 Scheduled appointments for the logged-in dietitian
  - 1 Checked In
  - 1 In Examination
  - 1 Closed
  - 1 Confirmed (manually or via Paid payment status)

**Navigate to**: `/admin/queue`

**Expected cockpit strip**:
```
إجمالي المحجوز    المؤكد حضورهم    الحاضرون بالعيادة    تم الكشف    المتبقي    الانتهاء المتوقع
      5                 1                   2              1           2         [HH:mm]
```

**Computed verification**:
- `totalBooked = 5` (3 Scheduled + 1 Checked In + 1 In Examination + 1 Closed = 5, No-Show/Cancelled excluded)

  > Wait — double-check: Closed is included in totalBooked. Yes: totalBooked = all non-Cancelled.

- `confirmed = 1` (the 1 Paid one)
- `inClinic = 2` (1 Checked In + 1 In Examination)
- `completed = 1` (1 Closed)
- `remaining = 2`
- `estFinishTime = now + 2×30min`

---

## Scenario 4: Confirmation Status Toggle

**Setup**:
- Log in as `receptionist` or `admin`
- Find an appointment with `confirmationStatus: 'Unconfirmed'`

**Action**:
- Click the confirmation badge on the appointment card

**Expected**:
1. Badge immediately shows `'Confirmed'` (optimistic update)
2. Server action fires in background
3. On success: badge stays `'Confirmed'`
4. On failure: badge reverts to `'Unconfirmed'` with error toast

**Verify no dietitian can toggle**:
- Log in as dietitian
- Confirmation badge is **read-only** (no click handler)

---

## Scenario 5: Estimated Finish — Edge Cases

| Remaining | Expected `estFinishTime` |
|---|---|
| 0 | `'انتهى الدوام ✓'` |
| 1 | `now + 30min` formatted `HH:mm` |
| 10 | `now + 300min` formatted `HH:mm` |

---

## Scenario 6: Backward Compatibility — Receptionist View

**Login as**: receptionist

**Navigate to**: `/admin/queue`

**Expected**:
- Practitioner dropdown still visible (if multiple practitioners)
- Cockpit strip does **not** render
- All existing KPI cards (5-card ribbon) still present and correct
- Zero regressions in existing 265 tests

---

## Scenario 7: Type Safety Gate

```bash
pnpm exec tsc --noEmit 2>&1 | grep -v "InvoicesLedgerView\|PaymentsLedgerView"
# Must produce zero output (0 new type errors)
```

---

## Rollback Procedure

If the cockpit strip causes regressions:
1. `loggedInPractitionerId` is optional — removing it from the page immediately reverts to pre-feature behavior
2. The `custom_confirmation_status` ERPNext field is additive — removing it from the query causes graceful fallback to `'Unconfirmed'` for all records
3. The `ShiftMetrics` strip only renders when the prop is set — no prop = no strip
