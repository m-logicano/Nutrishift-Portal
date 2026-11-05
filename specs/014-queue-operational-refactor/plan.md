# Implementation Plan: Live Queue Telemetry, Dynamic Wait Severity & Booking Audit Trail

**Branch**: `014-queue-operational-refactor` | **Date**: 2026-11-04 | **Spec**: [specs/014-queue-operational-refactor/spec.md](specs/014-queue-operational-refactor/spec.md)

**Input**: User directives:
1. Clarification: Scheduled appointment time and queue telemetry (`الموعد الأصلي`, `التأخير`, `الموعد المحدث`, `وقت الحضور`, `مدة الانتظار`) belong on the live queue cards. What is internal audit only is the **booking creation timestamp** (`creation` / `booking_date_time`), showing when the reservation was booked (e.g. booked a month in advance).
2. Dynamic Configuration: `مدة الانتظار (Elapsed Wait Time)` severity color thresholds must be a dynamic config with default values (15m normal, 30m moderate), but changeable via clinic settings.

---

## Summary

1. **Rich Queue Card Telemetry**: Restore and harmoniously integrate `الموعد الأصلي` (Scheduled Slot), `التأخير` (Clinic Delay), and `الموعد المحدث` (Projected Appointment Time) alongside `وقت الحضور` (Arrival Time) and `مدة الانتظار` (Elapsed Wait Duration) across all queue card layouts (`QueueRowStripCard`, `QueueSplitTicketCard`, `QueuePatientCard`, `QueueTimingStrip`).
2. **Dynamic Severity Configuration**: Add `queueWaitThresholds` (`normalMinutes: 15`, `moderateMinutes: 30`) to `ClinicDefaultsSchema` in `src/modules/admin/clinic-settings.ts`. Persist in Redis and ERPNext Note, load via `getClinicDefaults()`, and pass to `batchComputeQueueTimings` in `LiveQueueBoard.tsx`.
3. **Booking Creation Audit Trail in Quick Card Modal**: Query `creation` from ERPNext `Patient Appointment` in `getPatientQuickCardDataAction`, pass `bookedAt` to `currentAppointment`, and display **تاريخ وتوقيت إجراء الحجز الفعلي (Booking Creation Timestamp)** in `PatientQuickCardModal.tsx` under **سجل حجز الموعد والتدقيق (Booking Audit Trail)**.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 24.x  
**Framework**: Next.js 16 (App Router), React 19  
**Storage**: MariaDB / ERPNext v15 (`Patient Appointment`), Redis 6379  
**Testing**: Vitest (`pnpm test`), ESLint, TypeScript compiler (`pnpm type-check`), Next.js build  
**Target Platform**: Desktop & Tablet Web (`/admin/queue`, `PatientQuickCardModal`)  
**Project Type**: Healthcare Clinical SaaS Web Application  
**Constraints**:
- Rule §1 (Fail Loud): No silent swallowing of dates or settings.
- Rule §2 (No Hardcoded Values): Default thresholds and Arabic labels in `src/config/queue.ts`, dynamic overrides in `ClinicDefaults`.
- Rule §4 (Non-Destructive Integration): Reusing native Frappe `creation` audit field and `ClinicDefaults` Note storage.
- Rule §5 & §8 (SOLID): Pure functions in `queue-card-timing.ts`, reusable widgets in `src/components/admin/queue/`.

---

## Constitution Check

| Principle | Status | Compliance Verification |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | Explicit parsing and fallback error reporting; date formatters do not swallow corrupted timestamps. |
| **II. No Hardcoded Values** | ✅ PASS | Centralized defaults in `src/config/queue.ts`, dynamic thresholds via `ClinicDefaultsSchema`. |
| **III. Plan Before Act** | ✅ PASS | Ratified implementation plan and design artifacts documented before code modifications. |
| **IV. Non-Destructive External Integration** | ✅ PASS | Standard ERPNext `creation` timestamp read via REST API; clinic defaults stored in Note DocType without touching core tables. |
| **V. SOLID Architecture** | ✅ PASS | `queue-card-timing.ts` pure calculation functions accept injectable thresholds; card presentation decoupled from data fetching. |
| **VI. Strict Type Safety** | ✅ PASS | Zod schemas validate threshold boundaries (`min(1)`, `max(180)`); full TypeScript strict mode compliance. |
| **VII. Quality Gate** | ✅ PASS | Verification gate requires `pnpm lint && pnpm type-check && pnpm test && pnpm build` to exit code 0. |

---

## Project Structure & Affected Files

```text
src/
├── config/
│   └── queue.ts                                # Centralized thresholds & Arabic labels
├── modules/
│   ├── admin/
│   │   ├── clinic-settings.ts                  # Add queueWaitThresholds to ClinicDefaultsSchema
│   │   └── appointment-desk.ts                 # Ensure creation field is selected
│   ├── appointments/
│   │   └── domain/
│   │       ├── queue-card-timing.ts            # Timing calculations with dynamic thresholds
│   │       └── queue-card-timing.test.ts       # Vitest tests covering dynamic thresholds & rich telemetry
│   └── billing/
│       └── types.ts                            # Add bookedAt to CurrentAppointmentSnapshot
├── actions/
│   └── admin.ts                                # Pass appointmentDoc.creation as bookedAt
└── components/
    └── admin/
        ├── LiveQueueBoard.tsx                  # Pass dynamic thresholds from defaults to batch timings
        ├── PatientQuickCardModal.tsx           # Display Booking Creation Timestamp in Audit Trail
        └── queue/
            ├── QueueTimingStrip.tsx            # Unified strip with Original Slot, Delay, Updated Slot, Arrival & Wait
            ├── QueueRowStripCard.tsx           # Flight-board row with 5 timing parameters
            ├── QueueSplitTicketCard.tsx        # Ticket layout with integrated scheduled & arrival metrics
            └── QueuePatientCard.tsx            # Grid card displaying rich timing strip
```

---

## Phase Details

### Phase 1: Dynamic Configuration in Clinic Defaults
1. Update `ClinicDefaultsSchema` in `src/modules/admin/clinic-settings.ts`:
   ```ts
   queueWaitThresholds: z
     .object({
       normalMinutes: z.number().int().min(1).max(180).default(15),
       moderateMinutes: z.number().int().min(1).max(240).default(30),
     })
     .default({ normalMinutes: 15, moderateMinutes: 30 }),
   ```
2. Update `DEFAULT_CLINIC_DEFAULTS` to include `queueWaitThresholds`.

### Phase 2: Domain Timing Engine Dynamic Thresholds & Rich Parameters
1. In `src/modules/appointments/domain/queue-card-timing.ts`:
   - Enhance `computeQueueCardTiming` to accept optional `thresholds?: { normalWaitMinutes: number; moderateWaitMinutes: number }`.
   - Ensure all parameters are computed:
     - `scheduledTimeFormatted`: 12h formatted original slot (`11:00 ص`).
     - `delayMinutes`: Delay variance relative to scheduled slot.
     - `projectedTimeFormatted`: Projected consultation start time (`4:36 م`).
     - `arrivalTimeFormatted`: Physical check-in arrival time (`02:52 م`).
     - `elapsedWaitMinutes`: Live waiting room duration.
     - `waitingSeverity`: Evaluated dynamically against passed thresholds.
     - `consultationElapsedMinutes` & `consultationElapsedLabel`: For in-exam patients.
2. Update `queue-card-timing.test.ts` to test dynamic thresholds (e.g. customized 20m / 45m).

### Phase 3: Presentation Layouts (Queue Cards & Row Strips)
1. In `src/components/admin/LiveQueueBoard.tsx`:
   - Pass `defaults?.queueWaitThresholds` to `batchComputeQueueTimings`.
2. In `src/components/admin/queue/QueueTimingStrip.tsx`:
   - Re-introduce `الموعد الأصلي`, `التأخير` (when >0), and `الموعد المحدث`, alongside `وقت الحضور` and `مدة الانتظار`.
3. In `src/components/admin/queue/QueueRowStripCard.tsx`:
   - Structure Section 3 into a clean, modern multi-box telemetry strip displaying:
     1. `الموعد الأصلي` (Scheduled Slot)
     2. `التأخير` (Delay indicator with alert styling when delayed)
     3. `الموعد المحدث` (Projected Slot)
     4. `وقت الحضور` (Arrival Time)
     5. `مدة الانتظار` (Elapsed Wait with dynamic severity color)
4. In `src/components/admin/queue/QueueSplitTicketCard.tsx` & `QueuePatientCard.tsx`:
   - Integrate the scheduled slot, delay, projected time, arrival time, and elapsed wait duration.

### Phase 4: Booking Creation Timestamp Audit Trail in Modal
1. In `src/modules/billing/types.ts`:
   - Add `bookedAt?: string;` to `CurrentAppointmentSnapshot`.
2. In `src/actions/admin.ts`:
   - Populate `bookedAt: appointmentDoc.creation || undefined` in `getPatientQuickCardDataAction`.
3. In `src/components/admin/PatientQuickCardModal.tsx`:
   - Display **تاريخ ووقت تسجيل الحجز (Booking Creation Timestamp)** in the Audit Trail section, explicitly noting it as the booking transaction creation time.

### Phase 5: Verification Gate
- `vitest run src/modules/appointments/domain/queue-card-timing.test.ts`
- `pnpm lint`
- `pnpm type-check`
- `pnpm test`
- `pnpm build`
