# Quickstart & Validation Guide: 12-Hour View for Timing

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)
**Status**: Ready for Execution

## Prerequisites

- Node.js 20+ installed
- Repository dependencies installed (`npm install` or `pnpm install`)
- Dev server running on `http://localhost:3000` (optional for visual smoke testing)

---

## 1. Automated Unit Test Verification

A dedicated test suite `test/time-formatter.test.ts` validates all formatting rules, locale permutations, and edge cases.

### Run Command:
```bash
npx vitest run test/time-formatter.test.ts
```

### Expected Test Cases:
1. **Standard Conversions**:
   - `formatTime12h("14:30", { locale: "ar" })` -> `"2:30 م"`
   - `formatTime12h("14:30:00", { locale: "en" })` -> `"2:30 PM"`
   - `formatTime12h("09:15", { locale: "ar" })` -> `"9:15 ص"`
   - `formatTime12h("09:15", { locale: "en" })` -> `"9:15 AM"`
2. **Boundary Cases**:
   - Midnight (`"00:00"` / `"00:00:00"`) -> `"12:00 ص"` / `"12:00 AM"`
   - Noon (`"12:00"` / `"12:00:00"`) -> `"12:00 م"` / `"12:00 PM"`
   - Afternoon transition (`"12:01"`) -> `"12:01 م"`
   - Late night (`"23:59"`) -> `"11:59 م"`
3. **ISO Datetime Parsing**:
   - `"2026-11-01T14:30:00+02:00"` -> `"2:30 م"`
   - `"2026-11-01T08:00:00Z"` -> `"8:00 ص"` (extracted from time component)
4. **Range Formatting**:
   - `formatTimeRange12h("09:00", "21:00", { locale: "ar" })` -> `"9:00 ص – 9:00 م"`
   - `formatTimeRange12h("10:00", "14:00", { locale: "en" })` -> `"10:00 AM – 2:00 PM"`
5. **Defensive Robustness (No Crashes, No false 12:00)**:
   - `formatTime12h(null)` -> `"—"`
   - `formatTime12h(undefined)` -> `"—"`
   - `formatTime12h("")` -> `"—"`
   - `formatTime12h("corrupted")` -> `"—"`

---

## 2. Visual & Integration Smoke Scenarios

### Scenario 1: Reception Desk & Queue Board
1. Navigate to `/admin/appointments` (Reception Desk).
2. Observe the Working Hours chip in the top banner:
   - **Expected**: Renders as `9:00 ص – 9:00 م` (or configured clinic hours in 12h format).
3. Switch to `/admin/queue` (Live Queue Board).
4. Review appointments in the queue:
   - **Expected**: Every queue item displays appointment time in 12-hour format with `ص` or `م` (e.g. `2:30 م`).
5. Open an appointment in the Appointments Directory table:
   - **Expected**: "Appointment Time & Date" column renders `2:30 م` / `10:15 ص` instead of `14:30:00`.

### Scenario 2: Patient Booking Modal
1. Navigate to `/` (Patient Portal).
2. Click "حجز موعد جديد" (Book New Appointment).
3. Select service and date to populate available slots.
4. **Expected**: All slot buttons display in 12h format (e.g. `1:00 م`, `1:30 م`). Morning and evening sections show localized 12-h boundaries.
5. Select a slot:
   - **Expected**: The temporary reservation chip reads `تم حجز الموعد (1:30 م) مؤقتاً...`.
6. Proceed to Step 3 (Summary):
   - **Expected**: Confirmation step displays `الوقت: 1:30 م (30 دقيقة)`.

### Scenario 3: Appointments Widget (Patient Home)
1. In the Patient Portal, observe the Active Consultation card:
   - **Expected**: Shows `6:30 م (30 دقيقة)` next to the clock icon.
2. Click "إعادة جدولة الموعد" (Reschedule):
   - **Expected**: Reschedule slot picker displays buttons in 12h format (`2:00 م`, `2:30 م`).

---

## 3. Backend Invariant Check
1. Complete a booking flow from either receptionist quick booking or patient modal.
2. Check network payload or server action arguments:
   - **Expected**: `slotStartTime` remains `"14:30"` (canonical 24-hour).
   - **Expected**: ERPNext `appointment_time` receives `"14:30:00"`.
   - **Expected**: Redis slot lock key uses `slot:{id}:{date}:14:30`.
