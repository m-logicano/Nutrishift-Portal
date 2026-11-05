# Implementation Plan: Dynamic & Scalable Clinic Appointment Settings

**Branch**: `013-dynamic-clinic-appointment-settings` | **Date**: 2026-11-04 | **Spec**: [specs/013-dynamic-clinic-appointment-settings/spec.md](specs/013-dynamic-clinic-appointment-settings/spec.md)

**Status**: Ready for Implementation  

---

## 1. Summary

Eliminate hardcoded limits, magic numbers, static durations, inline status arrays, and silent error swallowing across the appointment management and queue processing modules. By introducing centralized configuration files (`src/config/appointments.ts` and `src/config/queue.ts`), connecting dynamic duration and currency resolution to `getClinicDefaults()`, utilizing domain status sets from `appointment.types.ts`, and implementing loud error surfacing on fetch failures, this plan brings the appointment lifecycle into strict compliance with Rule §1 (Fail Loud), Rule §2 (No Hardcoded Values), and Rule §5 (SOLID & Scalability).

---

## 2. Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`, no `any`)  
**Framework**: Next.js 16 (App Router, Server Actions, Server Components)  
**Primary Dependencies**: Zod 3.x, ioredis, BullMQ, date-fns  
**Storage**: ERPNext Healthcare MariaDB, Redis 6+  
**Testing**: Vitest (`test/appointment-state-guards.test.ts`, `test/timezone.test.ts`)  
**Target Platform**: Web (Desktop Reception & Clinical Stations)  
**Performance Goals**: Appointment list query < 250ms; zero formatter/config memory allocations on hot paths  
**Constraints**: Rule §1 Fail Loud (no silent error suppression); Rule §2 No Hardcoded Values; 100% backward compatibility for existing callers  

---

## 3. Constitution & Engineering Principles Check

| Principle / Rule | Compliance Status | Implementation Detail |
|---|---|---|
| **Fail Loud (Rule §1)** | ✅ PASS | `getAppointmentsList` ceases silently returning `[]` on ERPNext errors; action surfaces descriptive Arabic error messages and logs full stack traces. |
| **No Hardcoded Values (Rule §2)** | ✅ PASS | All page lengths, limits, TTLs, and magic strings extracted to `src/config/appointments.ts` and `src/config/queue.ts`. |
| **Plan Before Act (Rule §3)** | ✅ PASS | Formal spec, plan, research, data model, contracts, and quickstart completed before code edits. |
| **Single Responsibility (SOLID §5)** | ✅ PASS | Separation between configuration (`src/config/`), domain invariants (`appointment.types.ts`), infrastructure caches (`queue.cache.ts`), and desk adapters (`appointment-desk.ts`). |

---

## 4. Project Structure

### Documentation (this feature)
```text
specs/013-dynamic-clinic-appointment-settings/
├── spec.md              # Requirements, problem statement, and user stories
├── plan.md              # Implementation plan (this file)
├── research.md          # Audit findings, analysis, and architecture decisions
├── data-model.md        # Configuration schemas and domain constant references
├── quickstart.md        # Step-by-step verification scenarios
├── contracts/
│   └── dynamic-settings.contract.ts # Configuration and error schemas
└── tasks.md             # (To be generated via /speckit-tasks)
```

### Source Code Files Affected
```text
src/
├── config/
│   ├── appointments.ts                             # NEW: Centralized appointment config (limits, cache, defaults)
│   └── queue.ts                                    # NEW: Centralized queue & Redis config (TTLs, keys, sorting)
├── actions/
│   └── admin.ts                                    # UPDATED: Loud error handling on getAppointmentsListAction
├── modules/
│   ├── admin/
│   │   └── appointment-desk.ts                     # UPDATED: Use APPOINTMENTS_CONFIG, dynamic durations, fail loud
│   └── appointments/
│       ├── domain/
│       │   └── appointment.types.ts                # UPDATED: Export TERMINAL_STATUSES, UNATTENDED_STATUSES
│       ├── infrastructure/
│       │   ├── appointment.repo.ts                 # UPDATED: Use APPOINTMENTS_CONFIG limits and dynamic fallback
│       │   └── queue.cache.ts                      # UPDATED: Use QUEUE_CONFIG for TTLs and key prefixes
│       └── application/
│           ├── get-available-slots.action.ts       # UPDATED: Fallback to APPOINTMENTS_CONFIG.defaults.durationMinutes
│           ├── recalculate-queue.job.ts            # UPDATED: Use QUEUE_CONFIG and domain statuses
│           └── process-no-shows.job.ts             # UPDATED: Use domain NO_SHOW_ELIGIBLE_STATUSES
test/
└── appointment-dynamic-config.test.ts              # NEW: Tests verifying config derivation, dynamic overrides, and error surfacing
```

---

## 5. Implementation Phases & Architecture

### Phase 1: Configuration Infrastructure
1. Create `src/config/appointments.ts`:
   - `pagination`: `defaultDeskPageSize: 100`, `defaultBatchPageSize: 200`, `maxPageSize: 500`.
   - `cache`: `deskRevalidateSeconds: 30`, `tag: 'doctype-appointment'`.
   - `defaults`: `durationMinutes: 30`, `currency: 'EGP'`, `appointmentType: 'Nutrition Consultation'`.
   - `fallbacks`: `practitionerNameAr: 'طبيب استشاري'`, `patientSalutationAr: 'عزيزي العميل'`.
2. Create `src/config/queue.ts`:
   - `redisTtl`: `slotHoldSeconds: 90`, `queueStateSeconds: 60`, `doctorDelaySeconds: 300`, `alertDedupSeconds: 21600`.
   - `sorting`: `unrankedTieBreakerIndex: 9999`.
   - `keyPrefixes`: `slotHold`, `bookingSeq`, `queueState`, `doctorDelay`, `alertDedup`.

### Phase 2: Domain Status Refinement in `appointment.types.ts`
1. Export `TERMINAL_STATUSES: readonly AppointmentStatus[] = ['Closed', 'Cancelled']`.
2. Export `UNATTENDED_STATUSES: readonly AppointmentStatus[] = ['Scheduled', 'Checked In']`.

### Phase 3: Refactor `appointment-desk.ts`
1. Replace inline `100` with `APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize`.
2. Replace inline `30` with `APPOINTMENTS_CONFIG.cache.deskRevalidateSeconds`.
3. Support optional `limit` parameter in `AppointmentFilters`.
4. Replace hardcoded `'طبيب استشاري'` with `APPOINTMENTS_CONFIG.fallbacks.practitionerNameAr`.
5. Remove silent `catch (err) { return []; }`. Rethrow typed error with descriptive context (Rule §1: Fail Loud).

### Phase 4: Refactor Infrastructure & Background Jobs
1. `queue.cache.ts`: Consume `QUEUE_CONFIG.redisTtl` and `QUEUE_CONFIG.keyPrefixes`.
2. `appointment.repo.ts`: Consume `APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize` and `TERMINAL_STATUSES`.
3. `recalculate-queue.job.ts`: Consume `QUEUE_CONFIG.sorting.unrankedTieBreakerIndex` (replace 9999) and `APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize`.
4. `process-no-shows.job.ts`: Consume `NO_SHOW_ELIGIBLE_STATUSES` from `appointment.types.ts`.
5. `get-available-slots.action.ts`: Consume `APPOINTMENTS_CONFIG.defaults.durationMinutes`.

### Phase 5: Verification & Quality Gates
1. Unit Tests: Create `test/appointment-dynamic-config.test.ts`.
2. Run full test suite: `pnpm test`.
3. Run verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
