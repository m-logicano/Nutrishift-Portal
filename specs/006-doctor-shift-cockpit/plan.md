# Implementation Plan: Doctor's Shift Cockpit (شريط قيادة دوام الطبيب)

**Branch**: `006-doctor-shift-cockpit` | **Date**: 2026-11-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/006-doctor-shift-cockpit/spec.md`

---

## Summary

Add a role-aware **Doctor's Shift Cockpit** strip to `LiveQueueBoard` that auto-locks to the logged-in dietitian's practitioner ID and displays 6 real-time shift metrics (Total Booked, Confirmed, In Clinic, Completed, Remaining, Est. Finish Time). Receptionists and admins are unaffected.

The feature also introduces a `ConfirmationStatus` type + ERPNext custom field, a new `computeShiftMetrics` pure function, and a `updateConfirmationStatusAction` server action — all following the existing module pattern.

---

## Technical Context

**Language/Version**: TypeScript 5.x, strict mode

**Primary Dependencies**: Next.js 16 App Router (RSC + Server Actions), React 18, Zod 3.x, ERPNext REST API (Frappe), Redis (ioredis)

**Storage**: ERPNext `Patient Appointment` DocType (custom field `custom_confirmation_status`); no new DB tables or Redis keys

**Testing**: Vitest (265 existing tests; new `test/shift-metrics.test.ts`)

**Target Platform**: Node.js server-side (Next.js), browser client for cockpit UI

**Project Type**: Web application (Next.js fullstack)

**Performance Goals**: Cockpit metrics computed in O(n) over ~100 appointments; ≤1ms per render cycle. No new network calls on the client for metrics display.

**Constraints**: No new ERPNext round-trips for cockpit rendering. Backward compat: `loggedInPractitionerId` prop is optional — all existing call sites still compile unchanged.

**Scale/Scope**: Single clinic, ≤100 appointments/day, 2–4 active practitioners

---

## Constitution Check

*Constitution is an unfilled template — applying the project's de-facto engineering principles from AGENTS.md.*

| Gate | Check | Status |
|---|---|---|
| **Fail Loud** | `updateConfirmationStatusAction` always returns discriminated union; no silent fallbacks | ✅ |
| **No Hardcoded Values** | Status strings in `appointment.types.ts`, duration from `ClinicDefaults`, timezone from clinic config | ✅ |
| **Plan Before Act** | This document IS the plan | ✅ |
| **No Backward Compat Without Authorization** | `loggedInPractitionerId` prop is optional; `requireStaff` widened to include `'dietitian'` (additive, not breaking) | ✅ |
| **SOLID** | `computeShiftMetrics` is single-responsibility pure function; `ShiftMetricsCockpit` is a separate component from `LiveQueueBoard` | ✅ |
| **Nested Routes Over Query Tabs** | No new routes/tabs introduced — cockpit is a strip within the existing queue page | ✅ N/A |
| **Components vs Views Separation** | New `ShiftMetricsCockpit.tsx` lives under `src/components/admin/` (reusable strip) | ✅ |
| **Clean Code** | `strict: true`, no `any`, functions ≤20 lines, max nesting 3 | ✅ |

---

## Project Structure

### Documentation (this feature)

```text
specs/006-doctor-shift-cockpit/
├── plan.md              ← This file (/speckit-plan output)
├── spec.md              ← Feature specification
├── research.md          ← Phase 0 research findings
├── data-model.md        ← Phase 1 entity & schema design
├── quickstart.md        ← Phase 1 validation guide
├── contracts/
│   └── shift-metrics.contract.md  ← Server action + prop contracts
└── tasks.md             ← Phase 2 output (/speckit-tasks — not yet created)
```

### Source Code (repository root)

```text
src/
├── modules/
│   ├── admin/
│   │   ├── appointment-desk.ts        [EXTEND] — add confirmationStatus field
│   │   └── shift-metrics.ts           [NEW]    — ShiftMetrics + computeShiftMetrics()
│   └── appointments/
│       └── domain/
│           └── appointment.types.ts   [EXTEND] — ConfirmationStatus type + constants
├── actions/
│   └── admin.ts                       [EXTEND] — updateConfirmationStatusAction
├── components/
│   └── admin/
│       ├── LiveQueueBoard.tsx          [EXTEND] — loggedInPractitionerId prop, cockpit strip
│       └── ShiftMetricsCockpit.tsx    [NEW]    — cockpit strip UI component
└── app/
    └── admin/
        └── queue/
            └── page.tsx               [EXTEND] — widen requireStaff, compute loggedInPractitionerId

test/
└── shift-metrics.test.ts              [NEW]    — unit tests for computeShiftMetrics
```

**Structure Decision**: Single Next.js project (Option 1). Feature is additive — new files + targeted extensions to 5 existing files.

---

## Phase 0: Research

> ✅ Complete — see [research.md](./research.md)

Key findings:
- Session → practitioner matching via `session.name` ↔ `PractitionerConfig.id` (case-insensitive)
- `loggedInPractitionerId` resolved server-side in page, passed as optional prop
- Metrics are pure-computed — zero extra network calls
- `estFinishTime` uses `Intl.DateTimeFormat` with `'Africa/Cairo'` timezone
- Confirmation fallback: `paymentStatus === 'Paid'` → `'Confirmed'`

---

## Phase 1: Design

> ✅ Complete — see [data-model.md](./data-model.md) and [contracts/](./contracts/)

---

## Implementation Phases (for tasks.md)

### Phase A — Foundation (no UI, pure backend)

**A1**: Add `ConfirmationStatus` to `src/modules/appointments/domain/appointment.types.ts`
- Export `type ConfirmationStatus = 'Unconfirmed' | 'Confirmed' | 'Declined'`
- Export `CONFIRMATION_STATUSES` and `DEFAULT_CONFIRMATION_STATUS` constants

**A2**: Extend `src/modules/admin/appointment-desk.ts`
- Add `custom_confirmation_status` to `DeskAppointmentDocSchema`
- Add `confirmationStatus?: ConfirmationStatus` to `TodayAppointmentItem`
- Add `"custom_confirmation_status"` to ERPNext fields query string (primary query)
- Add to fallback query as well (the 417-error retry path)
- Add mapping with fallback: `paymentStatus === 'Paid' ? 'Confirmed' : 'Unconfirmed'`

**A3**: Create `src/modules/admin/shift-metrics.ts`
- Export `ShiftMetrics` interface
- Export `computeShiftMetrics(appointments, practitionerId, defaultDurationMinutes)` pure function
- Full implementation as specified in `data-model.md`

**A4**: Add `updateConfirmationStatusAction` to `src/actions/admin.ts`
- Validate inputs (non-empty ID, valid status)
- `requireStaff('admin', 'receptionist')`
- ERPNext PATCH via `erpnext.put()`
- `revalidateTag('doctype-appointment')`
- `logAudit()`
- Return discriminated union `{ success: true } | { success: false; error: string }`

### Phase B — Unit Tests

**B1**: Create `test/shift-metrics.test.ts`
- 9 test cases covering all metric computations, edge cases (empty, remaining=0, practitioner filter)
- Run: `pnpm vitest run test/shift-metrics.test.ts` — all green before proceeding

### Phase C — Queue Page Update

**C1**: Extend `src/app/admin/queue/page.tsx`
- Change `requireStaff('admin', 'receptionist')` → `requireStaff('admin', 'receptionist', 'dietitian')`
- Add `resolveLoggedInPractitioner` helper function
- Compute `loggedInPractitionerId` and pass to `<LiveQueueBoard />`

### Phase D — UI Components

**D1**: Create `src/components/admin/ShiftMetricsCockpit.tsx`
- Props: `{ metrics: ShiftMetrics; practitionerName: string }`
- 6-cell horizontal strip (responsive — collapses to 3+3 on mobile)
- KPI cells: icon + Arabic label + number/value
- Est. Finish: clock icon + time string (or "انتهى الدوام ✓" badge)
- No interactions — read-only display

**D2**: Extend `src/components/admin/LiveQueueBoard.tsx`
- Add `loggedInPractitionerId?: string` to Props interface
- Add `useEffect` on mount: if `loggedInPractitionerId`, set `selectedPractitioner` to it
- Conditionally hide practitioner dropdown when `loggedInPractitionerId` is set
- Add `useMemo` for `shiftMetrics = computeShiftMetrics(filtered, selectedPractitioner, defaults.defaultAppointmentDurationMinutes)`
- Render `<ShiftMetricsCockpit>` strip between header and 5-card KPI ribbon when `loggedInPractitionerId || selectedPractitioner !== 'all'`

**D3**: Add confirmation status badge to appointment cards (in `LiveQueueBoard.tsx` or `QueueCard`)
- Small badge: `Unconfirmed → غير مؤكد (slate)`, `Confirmed → مؤكد ✓ (emerald)`, `Declined → اعتذر (rose)`
- Badge is clickable only for `admin`/`receptionist` roles — calls `updateConfirmationStatusAction` with optimistic toggle
- Dietitian sees badge as read-only

### Phase E — Verification Gate

```bash
pnpm vitest run                    # All 265+ tests pass
pnpm exec tsc --noEmit             # 0 new errors vs. pre-existing baseline
pnpm build                         # Clean build
```

### Phase F — Commit

```bash
git add src/modules/admin/shift-metrics.ts
git add src/modules/appointments/domain/appointment.types.ts
git add src/modules/admin/appointment-desk.ts
git add src/actions/admin.ts
git add src/components/admin/ShiftMetricsCockpit.tsx
git add src/components/admin/LiveQueueBoard.tsx
git add src/app/admin/queue/page.tsx
git add test/shift-metrics.test.ts
git commit -m "feat(cockpit): add Doctor Shift Cockpit with 6 KPIs, auto-lock, and confirmation status"
```

---

## Complexity Tracking

No constitution violations. All additions are:
- Pure functions (zero overhead)
- Optional props (zero breaking changes)
- Additive ERPNext field (non-destructive, fallback-safe)
