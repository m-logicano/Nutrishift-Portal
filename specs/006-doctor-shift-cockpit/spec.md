# Feature Spec: Doctor's Shift Cockpit (شريط قيادة دوام الطبيب)

**Feature ID**: 006
**Status**: Planning
**Author**: AI Assistant
**Date**: 2026-11-02

---

## Overview

The **Doctor's Shift Cockpit** is a real-time metrics strip rendered inside `LiveQueueBoard` that gives the logged-in doctor (dietitian role) a persistent at-a-glance command panel for their working day.

Today the Queue Board serves receptionists who see all practitioners at once. Doctors who look at the same page see an undifferentiated view with no self-focused summary. This feature adds a **role-aware, auto-locked cockpit** that surfaces the metrics a doctor actually needs to manage their shift.

---

## Problem Statement

Doctors currently have no way to quickly see:
1. How many patients are booked for *their* day (not the whole clinic)
2. How many of those are confirmed (expected to physically show up)
3. How many are already in the clinic right now
4. How many they still need to see
5. When they are likely to finish

This forces them to mentally count cards or ask reception, creating friction and cognitive load mid-shift.

---

## Goals

- Surface 6 time-contextual KPI metrics per practitioner in a compact strip
- Auto-detect the logged-in practitioner's ID from the session and lock the view to it
- Receptionists (non-dietitian staff) retain the existing "All Practitioners" dropdown — unaffected
- Introduce a `confirmation_status` field on appointments to power the "Expected Encounters" metric
- Estimated shift-end time based on remaining load and historical session duration
- Zero-cost to open: all metrics derived from the already-loaded `TodayAppointmentItem[]` array (no new ERPNext round-trip for the strip itself)

---

## Non-Goals

- Morning WhatsApp briefing automation (separate feature, out of scope)
- Historical analytics or multi-day views (separate feature)
- Push notifications or SSE — the existing 30-second polling is sufficient
- Modifying the receptionist view in any way

---

## User Roles

| Role | Sees |
|---|---|
| `dietitian` | Cockpit strip auto-locked to their own practitioner ID; practitioner dropdown hidden |
| `admin` | Cockpit strip with practitioner dropdown available (same as today); strip defaults to "all" |
| `receptionist` | No cockpit strip — unchanged existing view |

---

## User Stories

### User Story 1 (Priority: P1) — Doctor Shift Cockpit Metrics Strip 🎯 MVP
**As a** Doctor / Dietitian,
**I want to** view a real-time metrics strip with 6 core KPIs (Total Booked, Confirmed, In Clinic, Completed, Remaining, and Est. Finish Time) for today's shift,
**So that** I have immediate situational awareness of my workload and schedule pacing without calculating cards or calling reception.

**Acceptance Scenarios**:
1. When viewing appointments for a practitioner, the cockpit displays 6 distinct KPI cards derived from current appointments.
2. When `remaining === 0`, Est. Finish Time displays "انتهى الدوام ✓".
3. When `remaining > 0`, Est. Finish Time calculates `now + remaining × defaultDurationMinutes` in Africa/Cairo local time.
4. Paid appointments are counted as confirmed encounters even if unconfirmed manually.

### User Story 2 (Priority: P2) — Role-Based Auto-Lock & Practitioner Isolation
**As a** Doctor / Dietitian logging into the portal,
**I want** `/admin/queue` to authenticate my role, automatically select my practitioner schedule, and hide the clinic-wide practitioner dropdown,
**So that** my clinical view is focused strictly on my patients and prevents accidental queue mix-ups.

**Acceptance Scenarios**:
1. Users with `staffRole === 'dietitian'` are permitted by `requireStaff('admin', 'receptionist', 'dietitian')` to access `/admin/queue`.
2. The server resolves the dietitian's session name to `PractitionerConfig.id` and passes `loggedInPractitionerId`.
3. `LiveQueueBoard` auto-selects `loggedInPractitionerId` and hides the practitioner filter dropdown.
4. Admin/Receptionist roles retain the multi-practitioner dropdown selector as before.

### User Story 3 (Priority: P3) — Appointment Confirmation Status Tracking & Sync
**As a** Receptionist or Admin,
**I want to** view and toggle appointment confirmation status (`Unconfirmed` / `Confirmed` / `Declined`) directly from appointment cards,
**So that** patient arrival intent is recorded, synchronized with ERPNext, and reflected in the doctor's expected encounters KPI.

**Acceptance Scenarios**:
1. Each appointment card renders a confirmation badge with status styling.
2. Receptionists/Admins can click to update status via `updateConfirmationStatusAction` with immediate optimistic UI update and server rollback on failure.
3. Dietitians view confirmation status badges in read-only mode without mutation capabilities.
4. Server action updates `custom_confirmation_status` in ERPNext and invalidates `doctype-appointment` tag.

---

## Metrics Definition

### KPI 1 — إجمالي المحجوز (Total Booked)
All non-cancelled appointments for the doctor today.

```
totalBooked = appointments.filter(
  a => a.practitionerId === doctorId &&
       !['Cancelled'].includes(a.status)
).length
```

> **Rationale**: Cancelled appointments are excluded because the doctor will never see them. `No-Show` patients remain counted — they were expected until proven absent.

### KPI 2 — المؤكد حضورهم (Expected Encounters / Confirmed)
Appointments that are *confirmed* — the patient acknowledged they are coming.

```
confirmed = totalBooked.filter(
  a => a.confirmationStatus === 'Confirmed' ||
       a.paymentStatus === 'Paid'
)
```

> **Rationale**: Paying in advance is the strongest confirmation signal. WhatsApp-confirmed (manual flag by receptionist) is the secondary signal.

### KPI 3 — الحاضرون بالعيادة (In Clinic Now)
Patients who have physically arrived and are either waiting or being examined.

```
inClinic = filter(a => ['Checked In', 'In Examination'].includes(a.status))
```

### KPI 4 — تم الكشف (Completed Today)
Closed consultations.

```
completed = filter(a => a.status === 'Closed')
```

### KPI 5 — المتبقي (Remaining)
Active patients still ahead — in waiting room + currently in exam room.

```
remaining = inClinic.length  (= waiting + inExam)
```

### KPI 6 — الانتهاء المتوقع (Estimated Shift End)
```
estFinishTime = now + (remaining × avgSessionMinutes)
avgSessionMinutes = defaultAppointmentDurationMinutes (from ClinicDefaults, default 30)
```

---

## Confirmation Status Field

A new `confirmationStatus` field is required on `TodayAppointmentItem`:

```typescript
type ConfirmationStatus = 'Unconfirmed' | 'Confirmed' | 'Declined';
```

**Storage**: New ERPNext custom field `custom_confirmation_status` (Select type) on `Patient Appointment`.

**Mutation**: New server action `updateConfirmationStatusAction(appointmentId, status)` — receptionist taps a button to confirm after a phone call.

**Fallback**: If `custom_confirmation_status` is missing/empty, fall back to:
- `'Confirmed'` when `paymentStatus === 'Paid'`
- `'Unconfirmed'` otherwise

---

## Auto-Lock Logic

When the logged-in user's `staffRole === 'dietitian'`:
1. Resolve their practitioner ID by matching `session.name` or `session.userId` against `activePractitioners[].id` (ERPNext practitioner link ID)
2. Set `selectedPractitioner` state to that ID on mount — **non-overridable** (dropdown hidden)
3. If no match found, fall back to `'all'` (show all) with a warning badge

**Session fields available** (from `StaffSession`):
- `session.name` — display name (e.g., `"Mahmoud Mostafa"`)
- `session.userId` — Next-Auth internal user ID

**Mapping gap**: ERPNext `practitioner.id` (e.g., `"Mahmoud Mostafa"`) does not directly match any session field today. Resolution: add `practitionerId?: string` to `StaffSession` and populate it from the ERPNext login response (already available in `erpnext-login.ts`).

---

## ERPNext Manual Prerequisites

Before deploying:

1. Add `custom_confirmation_status` Select field to `Patient Appointment` DocType:
   - Options: `Unconfirmed\nConfirmed\nDeclined`
   - Default: `Unconfirmed`
   - Label: `Confirmation Status`

2. The existing `custom_check_in_timestamp` field (from the queue fix) must already be present.

---

## UI Placement

The cockpit strip is placed **between** the existing "Executive Clinical Header" (date/branch badges) and the "5-card KPI ribbon" that already exists in `LiveQueueBoard`.

It only renders when `staffRole === 'dietitian'` OR when `selectedPractitioner !== 'all'` (so admins who manually filter to one doctor also see their contextual summary).

---

## Acceptance Criteria

- [ ] Cockpit strip renders only for dietitian role or when filtered to single practitioner
- [ ] All 6 metrics update in real-time as appointment state changes (they are derived from React state — no polling required)
- [ ] Auto-lock: on dietitian mount, `selectedPractitioner` is set and dropdown is hidden
- [ ] `EstFinishTime` shows "N/A" when `remaining === 0`
- [ ] Confirmation status badge renders on each appointment card
- [ ] `updateConfirmationStatusAction` updates ERPNext and triggers `revalidateTag('doctype-appointment')`
- [ ] TypeScript strict-mode compliant — no `any`
- [ ] All existing 265 tests still pass
- [ ] New unit tests cover: metric computation, auto-lock logic, confirmation fallback
