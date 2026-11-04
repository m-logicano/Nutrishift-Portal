# Contract: Shift Metrics Server Action

**File**: `src/actions/admin.ts` (extended)
**Date**: 2026-11-02

---

## `updateConfirmationStatusAction`

### Purpose
Mutates `custom_confirmation_status` on a `Patient Appointment` document in ERPNext and invalidates the appointment cache tag.

### Signature

```typescript
'use server';

export async function updateConfirmationStatusAction(
  appointmentId: string,
  newStatus: ConfirmationStatus
): Promise<{ success: true } | { success: false; error: string }>
```

### Inputs

| Parameter | Type | Constraints |
|---|---|---|
| `appointmentId` | `string` | Non-empty ERPNext document name (e.g., `"APP-2026-00042"`) |
| `newStatus` | `ConfirmationStatus` | One of: `'Unconfirmed' \| 'Confirmed' \| 'Declined'` |

### Outputs

**Success**:
```typescript
{ success: true }
```

**Failure**:
```typescript
{ success: false; error: string }
// error: human-readable failure reason (not stack trace)
```

### Side Effects
1. PATCH `Patient Appointment/{appointmentId}` with `{ custom_confirmation_status: newStatus }`
2. Call `revalidateTag('doctype-appointment')` to invalidate the Next.js cache
3. Write to audit log: `logAudit({ action: 'confirmation_status_update', ... })`

### Auth Contract
- Requires `staffRole` ∈ `['admin', 'receptionist']` — dietitians cannot change confirmation status (they can only read it via the cockpit)
- Must call `requireStaff('admin', 'receptionist')` at the top of the action

### Error Handling
- If ERPNext returns non-2xx: return `{ success: false, error: 'فشل التحديث في النظام' }`
- If `appointmentId` is empty string: return `{ success: false, error: 'معرف الموعد مطلوب' }`
- If `newStatus` is not a valid `ConfirmationStatus`: return `{ success: false, error: 'حالة التأكيد غير صالحة' }`
- Never throw — always return a discriminated union

---

## `computeShiftMetrics` (Pure Function — No Network)

### Purpose
Derives all 6 cockpit KPIs from an in-memory appointments array. Not a server action — a pure TypeScript function exported from `src/modules/admin/shift-metrics.ts`.

### Signature

```typescript
export function computeShiftMetrics(
  appointments: TodayAppointmentItem[],
  practitionerId: string | 'all',
  defaultDurationMinutes: number,
): ShiftMetrics
```

### Invariants
- **Total ≥ Confirmed**: `metrics.confirmed ≤ metrics.totalBooked`
- **Remaining ≥ 0**: never negative
- **inClinic = Checked In + In Examination count**
- **estFinishTime** is `'انتهى الدوام ✓'` when `remaining === 0`, a valid time string otherwise
- Function is pure — same inputs → same outputs, no side effects, no I/O

---

## `LiveQueueBoard` Props Contract Extension

```typescript
// New optional prop added to existing Props interface
interface LiveQueueBoardProps {
  initialAppointments: TodayAppointmentItem[];
  activePractitioners: PractitionerConfig[];
  defaults: ClinicDefaults;

  /** 
   * When present (dietitian login), LiveQueueBoard locks selectedPractitioner
   * to this value and hides the practitioner dropdown.
   * When undefined (admin/receptionist), existing dropdown behavior preserved.
   */
  loggedInPractitionerId?: string;
}
```

### Backward Compatibility
- `loggedInPractitionerId` is **optional** — all existing call sites without it continue to compile and behave as before (open dropdown, all practitioners visible)
- No existing props are changed or removed

---

## Queue Page Server Contract

```typescript
// src/app/admin/queue/page.tsx — new logic added

// 1. Widen requireStaff to include 'dietitian'
const session = await requireStaff('admin', 'receptionist', 'dietitian');

// 2. Resolve practitioner ID for auto-lock
const loggedInPractitionerId = session.staffRole === 'dietitian'
  ? defaults.activePractitioners.find(
      (p) => p.id.toLowerCase().trim() === session.name.toLowerCase().trim() ||
             p.name.toLowerCase().trim() === session.name.toLowerCase().trim()
    )?.id
  : undefined;

// 3. Pass to component
<LiveQueueBoard
  initialAppointments={appointments}
  activePractitioners={defaults.activePractitioners}
  defaults={defaults}
  loggedInPractitionerId={loggedInPractitionerId}
/>
```

---

## ERPNext PATCH Contract

**Endpoint**: `PUT /api/resource/Patient Appointment/{name}`

**Payload**:
```json
{
  "custom_confirmation_status": "Confirmed"
}
```

**Expected Response**: ERPNext standard `{ "data": { ... full document ... } }` — we only check HTTP status 200.

**Error Response**: ERPNext returns HTTP 4xx/5xx — treated as failure, returns `{ success: false, error: '...' }`.
