# Feature Specification: Doctor Duty Telemetry Cockpit Refinements (Compact Size, Metrics Relocation, Doctor Filter Integration)

**Feature Branch**: `036-doctor-duty-telemetry`  
**Created**: 2026-11-07  
**Status**: Ready for Implementation  
**Target View**: `/admin/queue` (Live Patient Queue & Cockpit)

---

## 1. Executive Summary & Problem Statement

The Doctor Duty Telemetry component (`DoctorDutyTelemetryCard` - "لوحة متابعة دوام الطبيب والطابور") serves as the primary operational cockpit on `/admin/queue`. While functionally comprehensive, four UX, visual hierarchy, and data filtering issues have been identified:

1. **Bulky Visual Density (Non-compact)**: The widget container and its 6 bento metric cards currently occupy excessive vertical viewport space (`p-5 sm:p-7`, `space-y-6`, large `h-16 w-16` avatar boxes, oversized `text-2xl`/`text-3xl` numbers). It requires tight, compact padding, refined typography, and sleek proportions to optimize screen real estate.
2. **Redundant Secondary Tag**: The static footer caption `"تحديث فوري عبر نظام البصمة وجدول المواعيد"` adds clutter without operational utility and must be deleted.
3. **Misplaced Live Queue Metrics**: The key operational metrics summary (`حالات الانتظار الحالية: X • الحالات المتبقية: Y • مؤشر الالتزام: Z%`) currently sits in an isolated bottom footer strip. It must be moved directly into the dedicated shift timeline card **"مسار الدوام الفعلي اليوم"** (`DoctorDutyTimelineGauge`), harmonizing progress and workload in one place and allowing complete elimination of the redundant bottom strip.
4. **Unfiltered & Empty "All Doctors" Cockpit State**:
   - When the queue board opens, `selectedPractitioner` defaults to `'all'`.
   - The card displays `عيادة [--]` alongside `جميع الأطباء` with `--` values across almost all schedule cards because `practitionerSchedules['all']` is undefined.
   - The cockpit card itself lacks an interactive practitioner dropdown filter, requiring users to scroll down past the board to filter.
   - **Resolution**:
     - Integrate a prominent doctor filter directly inside the cockpit header.
     - When `"جميع الأطباء"` is selected, display `كافة العيادات` (instead of `عيادة [--]`), aggregate overall clinic operating hours from all schedules/settings, and compute clinic-wide attendance and exam telemetry.
     - When an individual doctor is selected from the cockpit filter, update `selectedPractitioner` across the board, loading that doctor's specific schedule, room, attendance, exams, and filtering the live queue cards below.

---

## 2. User Scenarios & Prioritized User Stories

### User Story 1 — Compact Cockpit Layout & Proportions (Priority: P1)

**As a** clinic receptionist or admin,  
**I want** the Doctor Duty Telemetry Cockpit to use a compact, sleek density,  
**So that** I can monitor doctor duty, attendance, and pacing without pushing the patient queue below the fold.

**Independent Test**: Load `/admin/queue`. Verify that padding is reduced to `p-4 sm:p-5`, icon container is `h-11 w-11 sm:h-12 sm:w-12`, bento cards use compact `p-3 sm:p-3.5` padding, and typography is scaled to `text-lg sm:text-xl font-black`.

**Acceptance Scenarios**:
1. **Given** the telemetry card renders,  
   **When** viewing on desktop or mobile,  
   **Then** the card padding is compact (`p-4 sm:p-5`) and inner spacing is `space-y-4`.
2. **Given** the 6 bento metric cards,  
   **When** displayed in the grid,  
   **Then** they use compact padding (`p-3 sm:p-3.5`) with balanced typography and sub-badges.

---

### User Story 2 — Removal of Redundant Text Tag & Clean Footer (Priority: P1)

**As a** clinic supervisor,  
**I want** unnecessary decorative text removed from the cockpit,  
**So that** only actionable operational data is visible.

**Independent Test**: Inspect the DOM of `DoctorDutyTelemetryCard`. Verify `"تحديث فوري عبر نظام البصمة وجدول المواعيد"` does not appear anywhere in the component.

**Acceptance Scenarios**:
1. **Given** `DoctorDutyTelemetryCard` renders,  
   **When** inspecting the component,  
   **Then** the string `"تحديث فوري عبر نظام البصمة وجدول المواعيد"` is absent.

---

### User Story 3 — Relocate Live Queue Metrics to "مسار الدوام الفعلي اليوم" (Priority: P1)

**As a** receptionist,  
**I want** live waiting cases, remaining cases, and punctuality percentage embedded directly inside the "مسار الدوام الفعلي اليوم" card,  
**So that** shift timing and queue load are unified in a single cohesive progress widget.

**Independent Test**: Verify `DoctorDutyTimelineGauge` renders the operational badge strip (`حالات الانتظار الحالية: X • الحالات المتبقية: Y • مؤشر الالتزام: Z%`) within its card, and the redundant bottom strip of `DoctorDutyTelemetryCard` is removed.

**Acceptance Scenarios**:
1. **Given** doctor telemetry has `waitingQueueCount: 3`, `remainingCount: 4`, `punctualityPercentage: 100`,  
   **When** `DoctorDutyTimelineGauge` is displayed,  
   **Then** the badge strip displays these exact numbers alongside the shift timeline gauge.
2. **Given** the metrics are moved into the timeline gauge,  
   **When** examining the bottom of `DoctorDutyTelemetryCard`,  
   **Then** no separate bottom footer strip is rendered.

---

### User Story 4 — Cockpit Doctor Filter & Real Data Resolution (Priority: P1)

**As an** administrator or receptionist,  
**I want** to select and filter doctors directly from the cockpit header,  
**So that** I can view individual doctor telemetry and filter the queue, and see valid aggregate data without `عيادة [--]` when viewing all doctors.

**Independent Test**: Load `/admin/queue`. Select a doctor from the cockpit header dropdown. Verify telemetry cards and queue board immediately update to that doctor's data. Switch to "جميع الأطباء" and verify it renders `كافة العيادات` without `[--]` and displays aggregated clinic schedule and queue telemetry.

**Acceptance Scenarios**:
1. **Given** `selectedPractitioner === 'all'`,  
   **When** viewing the cockpit header,  
   **Then** the room badge displays `كافة العيادات` (not `عيادة [--]`), and the clinic schedule hours are derived from active doctor schedules or clinic working hours.
2. **Given** the doctor selector in the cockpit header,  
   **When** the user selects a specific practitioner (e.g., "د. محمود مصطفى"),  
   **Then** the cockpit updates to show that doctor's room, specialty, schedule, actual clock-in, first exam, and caseload, and simultaneously filters the appointments in the queue below.
3. **Given** a doctor has appointments scheduled today,  
   **When** the practitioner dropdown options are generated,  
   **Then** all active practitioners and any practitioner present in today's appointments are included in the filter.

---

## 3. Requirements & Constraints

- **Strict Type Safety**: All props and telemetry objects must conform to Zod contracts.
- **Fail Loud**: If telemetry calculations fail, an explicit error boundary or fallback badge surfaces with full diagnostic logging.
- **No Hardcoded Copy**: All Arabic labels and copy must come from centralized dictionaries (`src/copy/tv-display.ts` or `src/copy/appointments.ts`).
- **Zero Test Regressions**: All existing vitest suites must pass without warnings.

---

> [!NOTE]
> **Cross-Reference Update (`specs/056-queue-telemetry-fixes`)**: Exhaustive mapping from `DoctorShiftStatus` to `DoctorOperationalStatus`, `dir="ltr"` isolation on signed delay labels, active split-shift window bounds, and `configurationError` cockpit alerts are specified in `specs/056-queue-telemetry-fixes/`.
