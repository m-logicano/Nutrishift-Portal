# Research: Doctor's Shift Cockpit (006)

**Phase**: 0 — Research & Unknowns
**Date**: 2026-11-02
**Feature**: specs/006-doctor-shift-cockpit

---

## R-001: How `selectedPractitioner` connects to logged-in dietitian

### Decision
Map via `StaffSession.name` → `PractitionerConfig.id` comparison (case-insensitive trim).

### Findings
- `requireStaff()` in `src/lib/auth/guards.ts` returns `StaffSession`:
  ```typescript
  { userId, email, name, kind: 'staff', staffRole, role, patientId? }
  ```
- `StaffSession` does NOT currently carry a `practitionerId` field.
- `PractitionerConfig.id` (in `ClinicDefaults.activePractitioners`) is the ERPNext `Practitioner` DocType name (e.g., `"Mahmoud Mostafa"`), which matches the human name field from ERPNext login.
- The Queue page passes `activePractitioners` as a prop to `LiveQueueBoard`. The component can receive the session name server-side and pass it as an additional prop `loggedInPractitionerId`.

### Rationale
Matching `session.name` to `PractitionerConfig.id` is the most direct zero-config approach that requires no new ERPNext fields. The `name` in the session comes from `profile.name` which ERPNext login sets to the practitioner's full name.

### Alternatives Considered
- **Add `practitionerId` to `StaffSession`**: Cleanest long-term. Requires touching `erpnext-login.ts` and NextAuth config. Deferred to avoid scope creep; can be done as a prerequisite task.
- **Lookup via ERPNext API on mount**: Adds a network round-trip per page load. Rejected — unnecessary latency.
- **Hard-code map in config**: Brittle. Rejected.

### Resolution
The Queue **page** (`src/app/admin/queue/page.tsx`) runs `requireStaff()` server-side. It has access to both `session` (staff name) and `defaults.activePractitioners`. It computes `loggedInPractitionerId` by finding the matching `PractitionerConfig.id` and passes it as a new prop. `LiveQueueBoard` receives it as `loggedInPractitionerId?: string` and uses it for auto-lock on dietitian mount.

---

## R-002: Where `activePractitioners` is populated

### Decision
From `getClinicDefaults()` in `src/modules/admin/clinic-settings.ts`, read from Redis then ERPNext.

### Findings
- `ClinicDefaults.activePractitioners` is an array of `PractitionerConfig` objects (`{ id, name, specialty, active }`).
- `getClinicDefaults()` reads from Redis cache first (key: `nutrishift_clinic_defaults`), then falls back to a hardcoded default list (one practitioner seeded).
- The `id` field is the ERPNext Practitioner link name — this is also what appears in `TodayAppointmentItem.practitionerId`.
- The `name` field is the display name in Arabic.

### Resolution
No change needed to `clinic-settings.ts`. The matching logic in the page is: `activePractitioners.find(p => p.id === session.name || p.name === session.name)?.id`.

---

## R-003: ERPNext `Patient Appointment` fields for confirmation tracking

### Decision
New ERPNext custom field `custom_confirmation_status` (Select, options: Unconfirmed/Confirmed/Declined).

### Findings
- ERPNext `Patient Appointment` already has these custom fields (provisioned in prior work):
  - `custom_check_in_timestamp` (Datetime)
  - `custom_fee_gross`, `custom_discount_amount`, `custom_net_amount` (Currency)
  - `custom_payment_status` (Select)
  - `custom_payment_mode` (Select)
- Adding one more Select field follows the established pattern — no schema migration beyond ERPNext Desk UI.
- The fallback (derive from `paymentStatus === 'Paid'`) is safe: a paid appointment is a confirmed one for metric purposes.

### Alternatives Considered
- **Use existing `status` field**: Not suitable — status tracks physical location, not confirmation intent.
- **Use `notes` field**: Unstructured. Rejected.
- **Store in Redis**: Would break ERPNext as source of truth. Rejected.

---

## R-004: Best pattern for estimated shift-end calculation

### Decision
`estFinish = now + remaining × defaultAppointmentDurationMinutes`.

### Findings
- Industry standard for simple shift estimators (e.g., Doctoralia, Zocdoc clinic-side tools) is a linear extrapolation using booked slot duration, not a rolling average.
- Rolling average requires storing historical session times — overkill for MVP.
- `defaultAppointmentDurationMinutes` is already available in `ClinicDefaults` (default 30 min).
- Result displayed as `HH:mm` in local clinic timezone (existing `getClinicToday()` pattern uses `'Africa/Cairo'`).

### Edge Cases
- `remaining === 0` → display "انتهى الدوام ✓" instead of a time.
- Estimated time is past midnight (very long shifts) → show "بعد منتصف الليل +Xd".
- `defaultAppointmentDurationMinutes === 0` → guard against division, treat as 30 min fallback.

---

## R-005: How to detect logged-in user's practitioner ID — dietitian role

### Decision
Server-side resolution in the Queue page; passed down as prop.

### Findings
- `requireStaff()` returns `staffRole: 'dietitian'` when user's ERPNext role maps to dietitian.
- The page already calls `requireStaff('admin', 'receptionist')` — this must be widened to `requireStaff('admin', 'receptionist', 'dietitian')` so dietitians can access the queue page.
- `session.name` (from NextAuth) is set to the practitioner's ERPNext name from `erpnext-login.ts`.

### Mapping Function (to add in queue page)
```typescript
function resolveLoggedInPractitioner(
  staffRole: StaffRole,
  sessionName: string,
  practitioners: PractitionerConfig[]
): string | undefined {
  if (staffRole !== 'dietitian') return undefined;
  const match = practitioners.find(
    (p) => p.id.toLowerCase().trim() === sessionName.toLowerCase().trim() ||
           p.name.toLowerCase().trim() === sessionName.toLowerCase().trim()
  );
  return match?.id;
}
```

---

## R-006: Cockpit metrics computation — pure function design

### Decision
All 6 metrics computed in a pure `computeShiftMetrics` function, memoized via `useMemo`.

### Signature
```typescript
interface ShiftMetrics {
  totalBooked: number;
  confirmed: number;
  inClinic: number;
  completed: number;
  remaining: number;
  estFinishTime: string | null;  // 'HH:mm' | 'انتهى الدوام ✓' | null
}

function computeShiftMetrics(
  appointments: TodayAppointmentItem[],
  practitionerId: string | 'all',
  defaultDurationMinutes: number
): ShiftMetrics
```

### Why Pure Function
- Testable in isolation (pure vitest unit test, no DOM needed)
- `useMemo(() => computeShiftMetrics(...), [appointments, practitionerId, defaultDurationMinutes])`
- Zero side effects; no ERPNext calls at read-time

---

## R-007: Confirmation status UI — receptionist interaction

### Decision
Inline badge on each appointment card in the queue; click toggles Unconfirmed ↔ Confirmed.

### Pattern (matching existing `AppointmentStatusBtn` approach)
- Optimistic update: toggle local state immediately
- Call `updateConfirmationStatusAction(id, newStatus)` server action in background
- On error: rollback + toast
- The action writes `custom_confirmation_status` to ERPNext and calls `revalidateTag('doctype-appointment')`

---

## Summary of Resolved Items

| Unknown | Resolved As |
|---|---|
| How to identify logged-in dietitian | Session name matched against `activePractitioners[].id` in server page |
| Where `activePractitioners` comes from | `getClinicDefaults()` via Redis → ERPNext |
| Confirmation field on ERPNext | New `custom_confirmation_status` Select field |
| Est. finish time formula | `now + remaining × defaultDurationMinutes` |
| Dietitian practitioner ID resolution | Server-side in queue page, passed as `loggedInPractitionerId` prop |
| Metrics computation architecture | Pure function `computeShiftMetrics`, memoized |
| Confirmation status mutation | New server action `updateConfirmationStatusAction`, optimistic UI |
