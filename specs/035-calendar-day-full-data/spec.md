# Feature Specification: Full Day Schedule & Complete Appointment Details on Calendar Day Click

**Feature Branch**: `035-calendar-day-full-data`  
**Created**: 2026-11-07  
**Status**: Ready for Planning  
**Target View**: `http://localhost:3001/admin/appointments?tab=calendar`  

---

## 1. Executive Summary & Problem Statement

The Appointments Calendar View (`/admin/appointments?tab=calendar`) allows receptionists and supervisors to visualize monthly and weekly capacity across clinic days.

When a user clicks on any calendar day card, an interactive inspector is triggered. However, the current inspector only provides a skeletal card preview (patient name, ID, time, service name). Critical operational and clinical data are missing:
1. **Missing Patient Contact & Communications**: Receptionists cannot see the patient's phone number or trigger direct WhatsApp / phone contact for confirmations or arrival checks.
2. **Missing Financial Status & Invoicing Telemetry**: No visibility into whether the patient paid (`Paid`, `Unpaid`, `Partially Paid`), the fee amounts (`netAmount`, `paidAmount`), or payment mode (`Cash`, `Card`, `Vodafone Cash`).
3. **Restricted to Single Doctor Scope**: Clicking a day card only queries appointments for the currently selected practitioner. Receptionists cannot view all appointments scheduled across all clinic doctors for that day without switching back and forth.
4. **Missing Front-Desk Lifecycle Actions**: Receptionists cannot check-in patients, mark no-shows, cancel appointments, or toggle confirmation status directly from the calendar inspector.
5. **No Deep-Link to Full Directory**: If receptionists need advanced batch actions, there is no direct link or shortcut to view that day inside the full Appointments Directory.
6. **Viewport Visibility**: When clicking a day in the upper rows of a 35-day grid, the inspector opens below the fold without auto-scrolling into clear focus.

This feature enriches the calendar day click experience by delivering **full day data**, complete operational appointment details, doctor filtering within the day, financial/contact transparency, and seamless navigation to the directory.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Comprehensive Appointment Cards with Contact & Financial Data (Priority: P1)

**As a** clinic receptionist,  
**I want to** click any day card on the calendar and see full details for every appointment on that day (phone number, doctor, financial status, fees, notes, queue timing),  
**So that** I have 100% operational context without switching screens.

**Why this priority**: Core user need. Receptionists manage attendance, billing, and patient communications on a day-by-day basis.

**Independent Test**: Click a day card with appointments. Verify patient phone (with call/WhatsApp link), practitioner name, payment badge (`مدفوع`, `غير مدفوع`), fee amount, notes, and timing details are clearly displayed.

**Acceptance Scenarios**:
1. **Given** an appointment has a phone number,  
   **When** viewing the day details inspector,  
   **Then** the phone number is displayed with clickable telephone (`tel:`) and WhatsApp (`wa.me`) shortcuts.
2. **Given** an appointment has billing details (`netAmount: 350`, `paidAmount: 350`, `paymentStatus: 'Paid'`),  
   **When** viewing the appointment card in the day inspector,  
   **Then** a green `مدفوع (350 ج.م)` badge is rendered with payment mode indicator.
3. **Given** an appointment has administrative or medical notes,  
   **When** rendered in the day inspector,  
   **Then** the notes are shown in a clean, high-contrast callout container.

---

### User Story 2 - Full Day Scope & Multi-Doctor Schedule Toggle (Priority: P1)

**As a** receptionist or clinic supervisor,  
**I want to** see either all clinic appointments for the selected day or filter by doctor directly inside the day inspector,  
**So that** I can assess the entire clinic's operational load on that date.

**Why this priority**: Receptionists need to see everything happening in the clinic on a given day, not just one doctor at a time.

**Independent Test**: Click on a day card with appointments across multiple doctors. Toggle between "جميع الأطباء" and specific doctors in the day inspector.

**Acceptance Scenarios**:
1. **Given** multiple doctors have bookings on the clicked date,  
   **When** opening the day inspector,  
   **Then** a doctor filter selector allows viewing all appointments (`الكل`) or filtering to an individual doctor.
2. **Given** "الكل" (All Doctors) is active,  
   **When** rendering cards,  
   **Then** each appointment card displays the doctor's name and avatar badge clearly.

---

### User Story 3 - Interactive Front-Desk Actions & Confirmation Toggles (Priority: P2)

**As a** receptionist,  
**I want to** update appointment statuses (تسجيل حضور بالعيادة, إلغاء, لم يحضر) and toggle confirmation (`تأكيد الموعد`),  
**So that** I can process arrivals and confirmations right from the calendar view.

**Why this priority**: Eliminates friction and double-work; receptionists don't need to jump to other screens just to confirm or check in a patient.

**Independent Test**: Click "تسجيل حضور" or "تأكيد" on an appointment in the day inspector. Verify status updates immediately with optimistic UI and ERPNext synchronization.

**Acceptance Scenarios**:
1. **Given** an appointment with status `Scheduled`,  
   **When** the user clicks `تسجيل حضور`,  
   **Then** the status updates to `Checked In`, status badge turns amber, and success notification is displayed.
2. **Given** an appointment is unconfirmed,  
   **When** the user clicks `تأكيد الموعد`,  
   **Then** the confirmation status updates to `Confirmed` and reflects across the portal.

---

### User Story 4 - Seamless Jump to Full Directory & Viewport Auto-Scroll (Priority: P2)

**As a** receptionist,  
**I want** the calendar view to smoothly scroll the Day Inspector into focus when clicked, and provide a 1-click button to open that day in the full Directory ledger,  
**So that** I never miss the opened details and can access complex batch/invoicing tools in one click.

**Why this priority**: Polishes navigation and cognitive continuity between calendar and directory.

**Acceptance Scenarios**:
1. **Given** a day card is clicked in row 1 or 2 of the month grid,  
   **When** selected,  
   **Then** the page smoothly scrolls the Day Inspector into view (`scrollIntoView({ behavior: 'smooth', block: 'nearest' })`).
2. **Given** the user wants full ledger access,  
   **When** clicking `عرض في سجل المواعيد الكامل`,  
   **Then** the interface switches to `tab=directory` pre-filtered to the clicked date.

---

## 3. Non-Functional Requirements & Governance

- **Zero Hardcoded Strings**: All new labels, tooltips, action buttons, and empty state copy must be added to `src/copy/appointments.ts` in Arabic and English.
- **Fail Loud**: Errors during status updates or appointment loading must trigger explicit toast notices; no silent failures.
- **Strict Typing**: All components and actions adhere to `TodayAppointmentItem` and strict TypeScript.
- **Responsive Layout**: High-density grid that adapts seamlessly between desktop, tablet, and mobile.
