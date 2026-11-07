# Quickstart Validation Guide: Doctor Daily Status & Queue Telemetry Parity

**Feature**: `021-doctor-daily-status-and-queue-telemetry`  
**Date**: 2026-11-05  
**Spec**: `specs/021-doctor-daily-status-and-queue-telemetry/spec.md`

---

## 1. Prerequisites & Setup

1. Ensure development server is running:
   ```bash
   pnpm dev
   ```
2. Navigate to `/admin/queue` in a browser.

---

## 2. Validation Scenarios

### Scenario 1: Telemetry Tile Separation (`slot_after_delay` vs `expected_slot_time`)
1. Open `/admin/queue`.
2. Locate a waiting patient with a delayed appointment (e.g., Original slot `02:45 م`, Doctor Delay `+240 د` / 4 hours).
3. **Verify**:
   - `الموعد الأصلي` renders `02:45 م`.
   - `الموعد بعد التأخير` (`slot_after_delay`) renders `06:45 م` with delay badge `+4 س تأخير`.
   - `الموعد الفعلي المتوقع` (`updated_slot`) renders the dynamically chained expected time (e.g. `06:45 م` or `07:15 م`).
   - Hovering over each tile reveals a tooltip explaining:
     - *الموعد بعد التأخير*: "وقت الحجز بعد إضافة تأخير الطبيب المبدئي عن موعد بدء الدوام".
     - *الموعد الفعلي المتوقع*: "الوقت المتوقع لدخول الكشف بناءً على سرعة الطابور والكشوفات السابقة".

### Scenario 2: Active Real-time Waiting Duration Ticker
1. Observe the `وقت الحضور` and `مدة الانتظار` tiles for a checked-in patient.
2. If patient arrived at `05:09 م` and clinic clock is `06:45 م`:
   - `مدة الانتظار` must display `1 س 36 د` (`96 دقيقة`), NOT `0 دقيقة`.
3. Keep the page open for 60 seconds without refreshing:
   - Verify `مدة الانتظار` advances by 1 minute automatically.

### Scenario 3: Doctor Daily Status Header Cockpit
1. In `/admin/queue`, select a doctor from the doctor filter dropdown (or view as doctor).
2. **Verify**:
   - The **Doctor Daily Status Header** renders prominently at the top of the queue.
   - Shows:
     - **مواعيد الدوام**: e.g. `09:00 ص - 01:00 م`.
     - **تأخير الطبيب**: e.g. `+240 د تأخير` (Red/Amber badge if delayed, Green if on time).
     - **وقت حضور الطبيب**: e.g. `12:45 م`.
     - **وقت بدء أول كشف**: e.g. `01:00 م`.
     - **متوسط مدة الكشف**: e.g. `18 دقيقة` (computed from today's completed visits).
     - **Patient Flow Indicator**:
       - `داخل الكشف الآن`: Patient name, entry time, and active duration timer.
       - `المريض القادم (Up Next)`: Patient name, scheduled slot, and projected entry.
       - `المريض التالي (After Next)`: Patient name.
3. When no patient has entered examination yet:
   - Verify the alert banner appears: `في انتظار بدء أول كشف — ستتحدث أوقات المواعيد فور بدء فحص أول مريض`.

---

## 3. Automated Test Execution

Run the co-located unit test suites:
```bash
pnpm test src/modules/appointments/domain/queue-card-timing.test.ts
pnpm test src/modules/appointments/domain/doctor-shift-telemetry.test.ts
```
Expected outcome: All test suites pass with 100% assertions green.
