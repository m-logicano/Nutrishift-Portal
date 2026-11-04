# Implementation Plan: Dynamic Doctor Delay Telemetry & Adaptive Predicted Examination Time

**Branch**: `016-doctor-delay-predicted-examination-time` | **Date**: 2026-11-04 | **Spec**: [specs/016-doctor-delay-predicted-examination-time/spec.md](specs/016-doctor-delay-predicted-examination-time/spec.md)

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 24.x  
**Framework**: Next.js 16 (App Router), React 19  
**Storage**: MariaDB / ERPNext v15 (`Patient Appointment`), Redis 6379  
**Testing**: Vitest (`pnpm test`), ESLint, TypeScript compiler (`pnpm type-check`), Next.js build  
**Target Platform**: Desktop & Mobile Web (`/admin/queue`, Live Queue Board)  
**Project Type**: Healthcare Clinical SaaS Web Application  
**Constraints**:
- Rule §1 (Fail Loud): Explicit numeric parsing, zero silent fallbacks, typed exceptions on invalid ranges.
- Rule §2 (No Hardcoded Values): System bounds in `src/config/queue.ts`, dynamic settings in `ClinicDefaultsSchema` (`src/modules/admin/clinic-settings.ts`), Arabic labels in `QUEUE_CONFIG.labels`.
- Rule §4 (Non-Destructive Integration): Reusing native Frappe `Patient Appointment` fields and existing Note-based settings storage.
- Rule §5 & §8 (SOLID Principles): Decoupled pure calculation engine in `queue-card-timing.ts`, presentation widgets strictly in `src/components/admin/queue/`.

---

## Constitution Check

| Principle | Status | Compliance Verification |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | Explicit range validation; mathematical bounds check prevents division by zero or NaN propagation. |
| **II. No Hardcoded Values** | ✅ PASS | Centralized defaults in `src/config/queue.ts`, dynamic overrides in `ClinicDefaultsSchema`. Zero magic strings or inline constants. |
| **III. Plan Before Act** | ✅ PASS | Full architecture review, technical research, and SpecKit design artifacts published before code implementation. |
| **IV. Non-Destructive External Integration** | ✅ PASS | ERPNext schema unchanged; custom calculation is pure domain application logic with Redis caching. |
| **V. SOLID Architecture** | ✅ PASS | Single-responsibility `queue-card-timing.ts` engine injected with dynamic settings. Presentation components consume immutable props. |
| **VI. Strict Type Safety** | ✅ PASS | Strict Zod validation on configuration payloads; zero `any` usage. |
| **VII. Quality Gate** | ✅ PASS | Verification gate requires `pnpm lint && pnpm type-check && pnpm test && pnpm build` to pass. |

---

## Project Structure & Affected Files

```text
src/
├── config/
│   └── queue.ts                                # System timing bounds, default thresholds, Arabic labels
├── modules/
│   ├── admin/
│   │   ├── clinic-settings.ts                  # Add QueueTimingSettingsSchema to ClinicDefaultsSchema
│   │   └── appointment-desk.ts                 # Fetch completed visits today with start/finish timestamps
│   ├── appointments/
│   │   ├── domain/
│   │   │   ├── queue-card-timing.ts            # Implement chained projection, adaptive pacing factor α, and delay math
│   │   │   └── queue-card-timing.test.ts       # Co-located unit tests covering all math & edge cases
│   │   └── infrastructure/
│   │       └── queue.cache.ts                  # Redis caching for doctor delay & pacing telemetry
│   └── billing/
│       └── types.ts                            # Telemetry type extensions
├── actions/
│   └── admin.ts                                # Pass completed visit metrics to LiveQueueBoard
└── components/
    └── admin/
        ├── LiveQueueBoard.tsx                  # Connect dynamic settings and chained batch timings
        └── queue/
            ├── QueueTimingStrip.tsx            # Updated slot, delay indicator, 4th-rank confidence badge
            ├── QueueRowStripCard.tsx           # Row flight-board layout telemetry integration
            ├── QueueSplitTicketCard.tsx        # Ticket layout telemetry integration
            └── QueuePatientCard.tsx            # Grid card layout telemetry integration
```

---

## Phase Details

### Phase 1: Dynamic Configuration in Clinic Defaults & System Config
1. **`src/config/queue.ts`**:
   - Add system bounds (`minDurationMinutes: 5`, `maxDurationMinutes: 120`, `minWindowRank: 1`, `maxWindowRank: 20`).
   - Add Arabic labels for projected slot (`الموعد المحدث`), delay (`تأخير`), on-time status (`في الموعد`).
2. **`src/modules/admin/clinic-settings.ts`**:
   - Introduce `QueueTimingSettingsSchema` inside `ClinicDefaultsSchema`:
     - `projectionWindowRank`: default 4 (configurable 1–20)
     - `delayThresholdMinutes`: default 10 (configurable 1–120)
     - `turnaroundBufferMinutes`: default 2 (configurable 0–30)
     - `enableAdaptivePacing`: default true
     - `minCompletedSamplesForPacing`: default 2
     - `maxPacingDurationMinutes`: default 90
     - `minPacingDurationMinutes`: default 5

### Phase 2: Domain Math Engine & Unit Tests
1. **`src/modules/appointments/domain/queue-card-timing.ts`**:
   - Implement `calculateAdaptivePacingMultiplier(completedVisits, settings)`.
   - Implement `batchComputeQueueTimings` with sequential chained accumulation:
     - Project start time of patient $k$ based on active exam finish + accumulated predicted durations of preceding waiting patients $1 \dots k-1$.
     - Calculate delay $T_{\text{delay}} = \text{ProjectedStart} - \text{ScheduledSlot}$.
     - Determine delay status (`on_time`, `minor_delay`, `major_delay`).
     - Flag `isInConfidenceWindow = rank <= projectionWindowRank` (default 4th).
2. **`src/modules/appointments/domain/queue-card-timing.test.ts`**:
   - Write unit tests for:
     - 0 completed visits (cold start) -> nominal duration.
     - 2+ completed visits -> correctly computes pacing factor $\alpha$.
     - Clamping of anomalous outlier visits (e.g. 150m consultation).
     - Chain propagation across 5 patients with non-zero delays.
     - Dynamic threshold overrides.

### Phase 3: Infrastructure Caching & Server Data Fetching
1. **`src/modules/appointments/infrastructure/queue.cache.ts`**:
   - Implement `writeDoctorPacingCache` and `readDoctorPacingCache`.
2. **`src/modules/admin/appointment-desk.ts`**:
   - In `getTodayAppointmentsDeskData`, collect today's completed visits with their actual elapsed times and nominal durations, passing them into `LiveQueueBoard`.

### Phase 4: UI Integration across All Queue Card Layouts
1. **`src/components/admin/LiveQueueBoard.tsx`**:
   - Pass completed visits and dynamic `defaults?.queueTimingSettings` to `batchComputeQueueTimings`.
2. **`src/components/admin/queue/QueueTimingStrip.tsx`**:
   - Display `الموعد الأصلي` vs `الموعد المحدث`.
   - Display dynamic delay badge (`+25 د تأخير`) when delayed, or (`في الموعد`) when on time.
   - For patients with `isInConfidenceWindow` (e.g. 4th in queue), display the high-confidence badge.
3. **`QueuePatientCard.tsx`**, **`QueueRowStripCard.tsx`**, **`QueueSplitTicketCard.tsx`**:
   - Verify seamless rendering across Bento, Row Strip, and Split Ticket view layouts.

---

## Verification Plan

### Automated Tests:
```bash
pnpm test src/modules/appointments/domain/queue-card-timing.test.ts
pnpm test
```

### Full Quality Gate:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
