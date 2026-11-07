# Quickstart & Verification Guide: Modern Clinical Calendar View

**Feature**: `026-calendar-view-modernization`  
**Target View**: `http://localhost:3001/admin/appointments?tab=calendar`  
**Date**: 2026-11-06  

---

## 1. Prerequisites & Environment Setup

1. Node.js 20+ and pnpm installed.
2. Local dev server running:
   ```bash
   pnpm dev
   ```
3. Authenticated session as staff/receptionist (`admin` or `receptionist` role).

---

## 2. Validation Scenarios

### Scenario 1: Theme Consistency & Visual Hierarchy (P1)
1. Navigate to: `http://localhost:3001/admin/appointments?tab=calendar`
2. **Verify**:
   - The calendar background is white (`bg-white`) with clean slate border (`border-slate-200/90`).
   - Day cells render in executive light styling with prominent day numbers.
   - Available days have soft emerald status pills (`متاح`) and remaining time indicators.
   - Booked days display amber/red badges (`حجز جزئي` or `مكتمل`).
   - Off-days (e.g. Friday weekends or unscheduled days) render with a muted pattern and `عطلة` badge.

### Scenario 2: Interactive Legend Filtering (P2)
1. Locate the interactive legend bar above the calendar grid.
2. Click the **"متاح"** legend filter chip.
3. **Verify**:
   - Days with open capacity are highlighted with an active emerald ring.
   - Non-matching days (fully booked or no schedule) are subtly dimmed (`opacity-35`).
4. Click **"الكل"** (or re-click the active chip).
5. **Verify**:
   - All calendar days restore to 100% standard opacity.

### Scenario 3: Day Inspector Drawer & Direct Booking (P1)
1. Click on any working day cell in the calendar.
2. **Verify**:
   - The selected cell receives an active gold ring (`#C59B48`).
   - The Day Inspector drawer opens on the side showing the formatted Arabic date (e.g., `السبت، 7 نوفمبر 2026`).
   - The drawer displays the day's appointment list and status count breakdown.
3. Click the primary button: **"حجز موعد في هذا اليوم"**.
4. **Verify**:
   - The `QuickAppointmentDialog` modal opens immediately.
   - The date field is automatically pre-filled with the clicked day's date.

### Scenario 4: Radix HoverCard Tooltip Telemetry (P2)
1. Hover your cursor over any day cell.
2. **Verify**:
   - The `DayCapacityTooltip` appears with a pure white glassmorphic popover (`bg-white/95 backdrop-blur-md shadow-xl`).
   - The popover displays:
     - Occupancy progress bar and percentage.
     - Scheduled vs. free minutes in Arabic (e.g., `المتاح: 4س 0د`).
     - Breakdown by appointment status (checked-in, in-examination, closed).

---

## 3. Automated Quality Gate

Run the mandatory verification gate before merging:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
Expected result: 0 errors, 0 warnings, all unit and integration tests passing.
