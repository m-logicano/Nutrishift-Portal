# Quickstart & Verification Guide

## Feature 044: Logical Day Chronological Ordering for Appointment Slots & Schedules

### 1. Overview
This feature ensures all doctor appointment slots, working windows, and roster views operate in strict chronological order across the 24-hour day (`00:00:00` to `23:59:59`).
Dawn/Night shifts (e.g. `01:00 AM - 05:00 AM`) appear chronologically first in their dedicated time band, followed by Daytime/Morning (`09:00 AM - 12:45 PM`), followed by Afternoon/Evening (`01:00 PM - 11:45 PM`).

### 2. Automated Test Commands
Run the targeted unit tests to verify chronological sorting and slot partition:

```bash
pnpm test test/appointment-slots.test.ts
pnpm test test/schedule-formatter.test.ts
```

### 3. Verification Checklist
1. **Appointment Booking Grid (`ReceptionSlotGrid`)**:
   - Open Reception Appointment Booking modal for Dr. Mahmoud Mostafa.
   - For a date with split shifts (`01:00 - 05:00` and `09:00 - 23:59`), verify:
     - Section 1: "الفترة الليلية / المبكرة (قبل 7:00 ص)" with slots starting at `01:00 ص` up to `04:45 ص`.
     - Section 2: "الفترة الصباحية (7:00 ص - 1:00 م)" with slots starting at `09:00 ص` up to `12:45 م`.
     - Section 3: "الفترة المسائية (بعد 1:00 م)" with slots starting at `01:00 م` up to `11:45 م`.
     - **Zero backwards jumps**: At no point does a slot time jump backwards (e.g. `12:45 م` to `01:00 ص` is eliminated).
2. **Roster Views (`/admin/staff/roster`)**:
   - Mode 2 (Today Timeline): Doctor row displays distinct period pills (`01:00 ص - 05:00 ص` and `09:00 ص - 11:59 م` with breaks), not a collapsed 23-hour single green bar.
   - Day View: Each period is listed distinctly in chronological sequence with breaks.
3. **Full Quality Gate**:
   ```bash
   pnpm lint && pnpm type-check && pnpm test && pnpm build
   ```
