# Research & Decision Log: Dynamic & Scalable Clinic Appointment Settings

## 1. Audit Findings & Hardcoded Settings Inventory

| File | Line(s) | Hardcoded Setting | Issue / Principle Violated | Resolution Strategy |
|---|---|---|---|---|
| `src/modules/admin/appointment-desk.ts` | 120, 139 | `limit_page_length=100` | Rule §2: Magic limit in URL query | Extract to `APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize` |
| `src/modules/admin/appointment-desk.ts` | 123, 142 | `revalidate: 30` | Rule §2: Hardcoded cache TTL | Extract to `APPOINTMENTS_CONFIG.cache.deskRevalidateSeconds` |
| `src/modules/admin/appointment-desk.ts` | 177 | `'طبيب استشاري'` | Rule §2: Hardcoded fallback Arabic copy | Extract to `APPOINTMENTS_CONFIG.fallbacks.practitionerNameAr` |
| `src/modules/admin/appointment-desk.ts` | 190 | `duration: rec.duration ?? 30` | Rule §2: Magic duration fallback | Fall back to `clinicDefaults.defaultAppointmentDurationMinutes` then `APPOINTMENTS_CONFIG.defaults.durationMinutes` |
| `src/modules/admin/appointment-desk.ts` | 211-214 | `catch (err) { return []; }` | Rule §1: Silent error absorption | Throw typed error; let Action handle loud error surfacing |
| `src/modules/appointments/infrastructure/appointment.repo.ts` | 30 | `limit_page_length=200` | Rule §2: Magic batch limit | Extract to `APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize` |
| `src/modules/appointments/infrastructure/appointment.repo.ts` | 23 | `['status', 'not in', ['Cancelled', 'Closed']]` | Duplicated inline statuses | Import `TERMINAL_STATUSES` from `appointment.types.ts` |
| `src/modules/appointments/infrastructure/appointment.repo.ts` | 38 | `rec.duration > 0 ? rec.duration : 30` | Rule §2: Magic duration fallback | Fall back to `APPOINTMENTS_CONFIG.defaults.durationMinutes` |
| `src/modules/appointments/infrastructure/queue.cache.ts` | 26, 50 | `ttlSeconds = 90` | Rule §2: Magic lock TTL | Extract to `QUEUE_CONFIG.redisTtl.slotHoldSeconds` |
| `src/modules/appointments/application/recalculate-queue.job.ts` | 36 | `limit_page_length=200` | Rule §2: Magic batch limit | Extract to `APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize` |
| `src/modules/appointments/application/recalculate-queue.job.ts` | 45 | `a.position_in_queue ?? 9999` | Rule §2: Magic sort sentinel | Extract to `QUEUE_CONFIG.sorting.unrankedTieBreakerIndex` |
| `src/modules/appointments/application/process-no-shows.job.ts` | 44 | `['status', 'in', ['Scheduled', 'Checked In']]` | Duplicated inline statuses | Import `NO_SHOW_ELIGIBLE_STATUSES` from `appointment.types.ts` |
| `src/modules/appointments/application/get-available-slots.action.ts` | 43 | `durationMinutes = input.durationMinutes || 30` | Rule §2: Magic duration fallback | Fall back to `APPOINTMENTS_CONFIG.defaults.durationMinutes` |

---

## 2. Key Architecture Decisions

### Decision 1: Configuration File Strategy (`src/config/` vs `.env`)
- **Context**: Rule §2 dictates that environment-specific secrets/URLs belong in `.env`, whereas static domain defaults and pagination limits belong in `src/config/`.
- **Decision**: Create `src/config/appointments.ts` and `src/config/queue.ts` as strongly-typed `as const` objects, with optional environment variable overrides for critical thresholds (e.g., `process.env.APPOINTMENT_DESK_PAGE_SIZE`).
- **Rationale**: Keeps configuration version-controlled, fully typed with autocomplete, and easy to adjust in a single file without altering business logic.

### Decision 2: Fallback Hierarchy for Clinical Values
- **Decision**: Establish a strict 4-tier resolution hierarchy for operational parameters (such as appointment duration):
  1. `input.durationMinutes` (Explicit user/request parameter)
  2. `doctorCustomization.service_overrides` (Doctor-specific service duration)
  3. `clinicDefaults.defaultAppointmentDurationMinutes` (Facility-level dynamic setting in Redis/ERPNext)
  4. `APPOINTMENTS_CONFIG.defaults.durationMinutes` (System immutable baseline fallback)
- **Rationale**: Gives clinic staff and doctors full dynamic control while providing a rock-solid, typed fallback that never fails.

### Decision 3: Fail-Loud Error Handling in `getAppointmentsList`
- **Context**: `getAppointmentsList` previously swallowed all query errors and returned `[]`. When ERPNext was down or token expired, users saw an empty table with no explanation.
- **Decision**: In `appointment-desk.ts`, rethrow the error with contextual metadata (`[Appointment Desk] Failed to fetch appointments list: ...`). Update `getAppointmentsListAction` in `src/actions/admin.ts` to return `{ success: false, error: ... }` so the frontend displays an explicit error toast/banner (Fail Loud).
