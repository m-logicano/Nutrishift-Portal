# Feature Specification: Modern Elegant Patient Queue Cards (Live Queue Board)

**Feature Branch**: `011-queue-patient-cards`  
**Created**: 2026-11-04  
**Status**: Ready for Implementation Plan  
**Target Surface**: `http://localhost:3001/admin/queue` (Reception & Doctor Live Queue Board)  
**Input**: Modern elegant design for patient / client cards in admin queue containing full needed info for queue and important parameters like waiting time, delay, original slot, updated slot, slot after delay, and quick actions.

---

## 1. Context & Problem Statement

The Live Queue Board (`http://localhost:3001/admin/queue`, powered by `LiveQueueBoard.tsx`) is the central operational command center for receptionists, dietitians, and clinic supervisors.

Currently, the patient card in the queue (`QueueCard`) is overly simplistic and lacks critical queue telemetry:
1. **Missing Timing & Delay Intelligence**:
   - Only the static booked time (`appt.appointmentTime`) is shown.
   - Staff cannot see how much the clinic or doctor is running late (`delay`).
   - Staff cannot see the recalculated or adjusted slot (`updated slot` / `slot after delay`).
   - Staff cannot see the patient's physical elapsed waiting time since arrival (`waiting time` in minutes).
   - Staff cannot provide patients with accurate estimates when asked: *"How much longer do I have to wait?"*
2. **Missing Operational Context**:
   - Financial status (Paid, Unpaid, Partially Paid) is hidden, causing receptionists to admit patients whose consultation fees have not been settled.
   - Appointment service type and expected duration are absent from the card summary.
3. **Suboptimal Visual Hierarchy**:
   - The card layout is dense and lacks elegant visual tiering between the token number, timing telemetry, patient identity, and action buttons.
   - Distinctive operational states (Up Next, In Examination, Delayed, Arriving) need clearer visual signifiers (color, motion, and contrast) that staff can read from across the reception desk or screen.

---

## 2. User Scenarios & Testing

### User Story 1 — Real-Time Timing Telemetry on Queue Cards (Priority: P1)

As a receptionist or clinic doctor,  
I want each patient card in the live queue to clearly display the original slot time, the current schedule delay, the recalculated projected slot, and the elapsed waiting duration,  
So that I know precisely where each patient stands, can communicate delays proactively, and know when to admit the next patient.

**Why this priority**: Core user requirement. Eliminates blind waiting and uncertainty in clinic queue management.

**Independent Test**:
- Load `/admin/queue` with checked-in appointments.
- Verify each card shows:
  1. Original Slot (e.g. `11:00 ص`)
  2. Delay badge (e.g. `+15 د تأخير` or `في الموعد`)
  3. Recalculated/Projected Slot (e.g. `11:15 ص`)
  4. Elapsed Waiting Time counter (e.g. `انتظار: 25 دقيقة` with color progression: green <15m, amber 15-30m, red >30m)
  5. Estimated wait remaining (e.g. `~10 دقائق متبقية`).

**Acceptance Scenarios**:
1. **Given** a patient with scheduled time `10:30` who checked in at `10:20`, and the doctor is running `15` minutes behind,  
   **When** viewing their queue card at `10:45`,  
   **Then** the card displays: Original Slot = `10:30 ص`, Delay = `+15 دقيقة`, Updated Slot = `10:45 ص`, Elapsed Wait = `25 دقيقة`, and Estimated Remaining = `0 دقيقة (جاهز للدخول)`.
2. **Given** a patient with scheduled time `11:30` at rank #3 in queue,  
   **When** viewing their card,  
   **Then** the card displays their projected slot after previous consultations and delay, along with the estimated waiting minutes remaining.

---

### User Story 2 — Modern Elegant Medical Visual Design & Hierarchy (Priority: P1)

As a clinic staff member,  
I want the patient cards to have an elegant, modern, tactile medical SaaS design with clear visual hierarchy,  
So that I can scan patient names, token numbers, status badges, and action buttons effortlessly without cognitive overload.

**Why this priority**: Elevates the user experience from a rudimentary list to a high-end, responsive clinical command board.

**Independent Test**:
- View cards across 1-col (mobile/tablet), 2-col, and 3-col desktop grid displays.
- Confirm card architecture has 4 clean tiers:
  1. Header Ribbon (Queue Token `#`, Status Pill, Priority/Up-Next badge, Confirmation Toggle)
  2. Patient & Service Bar (Name, Patient ID, Service Type badge, Doctor pill, Payment status badge)
  3. Timing Telemetry Strip (Original Slot → Delay → Updated Slot → Elapsed Wait)
  4. Action Dock (Admit/Finish button, No-Show button, Quick Card link).

**Acceptance Scenarios**:
1. **Given** the patient at Rank #1 in Waiting (`isFirst`),  
   **When** displayed on the queue board,  
   **Then** the card highlights with an active golden/amber glow, an animated subtle pulse, an "الدور القادم الآن (Up Next)" badge, and a high-contrast primary `إدخال للكشف` action button.
2. **Given** a patient currently in consultation (`In Examination`),  
   **When** displayed in the In Examination section,  
   **Then** the card highlights with a medical emerald theme, an active live consultation timer ("مستمر منذ X دقيقة"), and a primary `إنهاء الكشف` action button.

---

### User Story 3 — Financial & Clinical Context Badges (Priority: P2)

As a receptionist,  
I want to see the patient's payment settlement status (Paid / Partially Paid / Unpaid) and service type on the card,  
So that I do not admit an unpaid patient into the examination room without collecting dues first.

**Why this priority**: Prevents lost clinic revenue and eliminates back-and-forth between doctor room and reception desk.

**Independent Test**:
- Create appointments with different payment statuses (`Paid`, `Unpaid`, `Partially Paid`).
- Check that the queue card renders appropriate semantic badges:
  - Paid: Emerald badge `مسدد بالكامل ✓`
  - Unpaid: Rose badge `غير مسدد ✕` with subtle warning styling
  - Partially Paid: Amber badge `مسدد جزئياً` showing remaining amount.

**Acceptance Scenarios**:
1. **Given** an appointment with `paymentStatus = 'Unpaid'`,  
   **When** rendered in the queue,  
   **Then** the card shows a rose badge `غير مسدد` and warning tooltip, alerting the receptionist before admission.

---

### User Story 4 — One-Click Seamless Transitions & Quick Actions (Priority: P2)

As a doctor or receptionist,  
I want high-contrast, tactile action buttons (Admit, Finish, No-Show, Confirmation toggle, Quick Profile) directly on the card,  
So that I can manage queue flow in a single click with immediate feedback and loud error reporting.

**Why this priority**: Operational efficiency and rule compliance (Rule §1: Fail Loud).

**Acceptance Scenarios**:
1. **Given** a waiting patient,  
   **When** clicking `إدخال للكشف`,  
   **Then** the button shows a loading spinner, moves the card to `In Examination`, and updates shift KPIs without page reload.
2. **Given** an error from ERPNext during status transition,  
   **When** clicking an action button,  
   **Then** the card fails loudly with a visible toast/alert notification explaining the exact issue (never silent rollback).

---

## 3. Edge Cases

1. **Patient Arrives Extremely Early**:
   - Scheduled for `01:00 م`, checks in at `11:30 ص`.
   - Card handles negative delay gracefully: shows arrival time, original slot, notes "حضور مبكر", and positions them appropriately without showing negative wait times.
2. **Doctor Running Faster than Scheduled**:
   - Consultations finished earlier than duration; delay is zero or negative.
   - Delay badge displays `في الموعد المحدد (On Time)` in soft emerald.
3. **Unscheduled / Walk-in Patients**:
   - `appointmentTime` may be blank or immediate.
   - Card displays "حالة فورية / Walk-in" and sets original slot to check-in timestamp.
4. **Missing or Corrupted Timestamps**:
   - If `checkInTimestamp` is missing for a Checked In patient, fallback to `appointmentTime` without throwing runtime errors or blank screens.
5. **Multi-Doctor Filter vs All Doctors**:
   - When filter is set to "All Doctors", each card prominently displays the assigned doctor chip with their unique color tint.
   - When filter is set to a specific doctor, the doctor chip becomes compact to prioritize slot telemetry.

---

## 4. Requirements

### Functional Requirements

- **FR-001**: System MUST compute and display `Original Slot` (الموعد المحجوز) formatted in localized 12-hour format (`11:00 ص`).
- **FR-002**: System MUST compute and display `Delay` (تأخير العيادة/الطبيب) in minutes, visually flagged as on-time (<=0m), minor delay (1-15m), or major delay (>15m).
- **FR-003**: System MUST compute and display `Updated Slot / Slot after Delay` (الموعد المحدث بعد التأخير) by projecting scheduled time + delay + previous active appointments.
- **FR-004**: System MUST compute and display `Elapsed Waiting Time` (مدة الانتظار الحالية) in minutes since `checkInTimestamp`.
- **FR-005**: System MUST compute and display `Estimated Remaining Wait Time` (الوقت التقديري المتبقي للدخول) for each waiting patient.
- **FR-006**: System MUST display `Payment Status` badge (`مسدد بالكامل`, `غير مسدد`, `مسدد جزئياً`) with total net fee.
- **FR-007**: System MUST display `Appointment Service Type` (e.g. `كشف أول`, `متابعة`) and `Duration` (e.g. `30 د`).
- **FR-008**: System MUST display an interactive `Confirmation Status` toggle (`مؤكد`, `اعتذر`, `غير مؤكد`) with instantaneous feedback.
- **FR-009**: System MUST highlight the Up Next patient (#1 in queue) with dedicated animated border, priority badge, and prominent primary action.
- **FR-010**: System MUST display live consultation elapsed time for patients in `In Examination` state.
- **FR-011**: All time calculations and formatting MUST strictly respect Africa/Cairo timezone (`CLINIC_TIMEZONE`) and deterministic 12-hour format via `@/lib/formatters/time`.
- **FR-012**: All action triggers MUST adhere to Rule §1 (Fail Loud) — surfacing exact error reasons if ERPNext or database operations fail.
