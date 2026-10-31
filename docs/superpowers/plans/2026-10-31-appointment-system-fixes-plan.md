# Appointment System Fixes & Harmonization Plan
**Project:** Nutrishift Portal  
**Date:** 2026-10-31  
**Goal:** Implement the final appointment system plan resolving coloring inconsistencies, slot sizing and raster fragmentation, and slot reservation blocking race conditions, in strict alignment with Clean Architecture.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

---

## Global Constraints
- Preserve Clean Architecture layer boundaries: Domain (`domain/`), Application (`application/`), Infrastructure (`infrastructure/`), and UI (`components/`).
- Do not break existing passing tests; enhance test coverage for all new parameters.
- All code, comments, commit messages, and logs must be in English.
- Use `file://` hyperlinks for referencing files and symbols.

---

## Task 1: Fix `revalidateTag` Call in `appointment-desk.ts`
**Files:**
- Modify: `src/modules/admin/appointment-desk.ts`

- [ ] **Step 1: Write test for status update cache revalidation**
  Verify `updateAppointmentStatus` calls `revalidateTag('doctype-appointment')` without second argument.
- [ ] **Step 2: Update `src/modules/admin/appointment-desk.ts`**
  Change line 154 from `revalidateTag('doctype-appointment', { expire: 0 })` to `revalidateTag('doctype-appointment')`.
- [ ] **Step 3: Run tests and commit**
  Verify `npx vitest run test/admin-reception-booking.test.ts` passes.
  Commit: `fix(appointments): correct revalidateTag call signature in appointment desk`

---

## Task 2: Duration-Aware Redis Slot Holds in `queue.cache.ts`
**Files:**
- Modify: `src/modules/appointments/infrastructure/queue.cache.ts`
- Create/Modify: `test/appointment-slot-holds.test.ts`

- [ ] **Step 1: Write tests for duration-aware slot holds**
  Test `acquireSlotHold` with `durationMinutes`, verifying `startMinutes` and `endMinutes` are stored in payload.
  Test `getActiveHoldIntervals` returns active intervals with `startMinutes`, `endMinutes`, `expiresAt`, `holderId`.
- [ ] **Step 2: Update `src/modules/appointments/infrastructure/queue.cache.ts`**
  Add `durationMinutes` to `acquireSlotHold`.
  Export `HoldInterval` interface and implement `getActiveHoldIntervals`.
- [ ] **Step 3: Run tests and commit**
  Verify tests pass.
  Commit: `feat(appointments): add duration-aware slot holds and interval scanning in queue cache`

---

## Task 3: Duration-Aware Slot Generator with Raster & Buffer in `slot-generator.ts`
**Files:**
- Modify: `src/modules/appointments/domain/slot-generator.ts`
- Modify: `test/appointment-service-driven-slots.test.ts`

- [ ] **Step 1: Write tests for raster stepping, bufferMinutes, lead-time, and hold intervals**
  Test raster-based generation (15m step with 45m service).
  Test bufferMinutes between appointments (10m gap).
  Test leadTimeMinutes for current day.
  Test overlapping hold intervals blocking candidate slots across their full duration.
- [ ] **Step 2: Update `src/modules/appointments/domain/slot-generator.ts`**
  Add parameters `bufferMinutes`, `rasterMinutes`, `leadTimeMinutes`, and `heldIntervals`.
  Incorporate hold intervals and buffer into `allBlocked`.
  Step cursor by `rasterMinutes` with `MAX_SLOTS = 150` safety cap.
- [ ] **Step 3: Run tests and commit**
  Verify `test/appointment-service-driven-slots.test.ts` passes.
  Commit: `feat(appointments): implement raster-based slot generation with buffer and duration-aware hold blocking`

---

## Task 4: Wire Duration & Hold Intervals in Application & Actions Layer
**Files:**
- Modify: `src/modules/appointments/application/get-available-slots.action.ts`
- Modify: `src/actions/appointments.ts`

- [ ] **Step 1: Update `get-available-slots.action.ts`**
  Fetch `getActiveHoldIntervals` alongside `getActiveHolds`.
  Pass `heldIntervals`, `bufferMinutes = 0` (or clinic default), `rasterMinutes = 15`, `leadTimeMinutes = 30` to `generateAvailableSlots`.
- [ ] **Step 2: Update `src/actions/appointments.ts`**
  Add optional `durationMinutes?: number` to `acquireSlotLeaseAction`.
- [ ] **Step 3: Run tests and commit**
  Run `npx vitest run test/appointment-service-driven-slots.test.ts`.
  Commit: `feat(appointments): wire hold intervals and duration parameter into slot query and lease actions`

---

## Task 5: Harmonize Status & Reschedule in `AppointmentsWidget.tsx`
**Files:**
- Modify: `src/components/portal/AppointmentsWidget.tsx`

- [ ] **Step 1: Fix badge color for `Scheduled` status**
  Change `Scheduled` badge from green to Amber (`bg-amber-500/10 text-amber-400 border-amber-500/20`), preserving Emerald exclusively for `Checked In`.
- [ ] **Step 2: Pass service duration to `acquireSlotLeaseAction` in reschedule workflow**
  Pass `reschedulingApt.durationMinutes` when acquiring slot lease.
- [ ] **Step 3: Verify build and commit**
  Run `npx tsc --noEmit`.
  Commit: `fix(portal): align scheduled appointment badge color to amber and pass duration to reschedule lease`

---

## Task 6: 3-State Colors & Morning/Evening Segments in `AppointmentBookingModal.tsx`
**Files:**
- Modify: `src/components/portal/AppointmentBookingModal.tsx`

- [ ] **Step 1: Implement 3-state slot rendering with legend**
  Available (emerald/slate border), Held by other (amber dashed with "مؤقت"), Booked (disabled strikethrough).
- [ ] **Step 2: Segment slots into Morning (صباحي) and Evening (مسائي)**
  Split slots at 13:00 with section headers and count indicators.
  Remove `max-h-56` scroll trap for comfortable responsive layout.
- [ ] **Step 3: Pass `selectedService.duration_minutes` to `acquireSlotLeaseAction`**
- [ ] **Step 4: Verify build and commit**
  Run `npx tsc --noEmit`.
  Commit: `feat(portal): add 3-state slot coloring, morning/evening segmentation, and responsive layout in booking modal`

---

## Task 7: Morning/Evening Segments & Duration Badges in `ReceptionSlotGrid.tsx`
**Files:**
- Modify: `src/components/admin/ReceptionSlotGrid.tsx`
- Modify: `src/components/admin/QuickBookingForm.tsx`

- [ ] **Step 1: Add Morning/Evening sections and duration badges to `ReceptionSlotGrid.tsx`**
  Add duration badge (`د30`, `د45`) below time.
  Group slots into Morning and Evening.
- [ ] **Step 2: Wrap `onSlotSelect` in `useCallback` in `QuickBookingForm.tsx`**
- [ ] **Step 3: Verify build and commit**
  Run `npx tsc --noEmit`.
  Commit: `feat(admin): add time segmentation and duration badges to reception slot grid`

---

## Task 8: Remove Legacy `bookQuickAppointment` Bypass & Deprecated Action
**Files:**
- Modify: `src/modules/admin/appointment-desk.ts`
- Modify: `src/actions/admin.ts`

- [ ] **Step 1: Remove `bookQuickAppointment` from `appointment-desk.ts`**
- [ ] **Step 2: Remove `quickBookAppointmentAction` from `actions/admin.ts`**
- [ ] **Step 3: Run full test suite & TypeScript check**
  Run `npx tsc --noEmit` and `npx vitest run`.
  Commit: `refactor(admin): remove deprecated bookQuickAppointment bypass in favor of clean architecture action`
