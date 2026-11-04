# UI Surfaces Integration Contract: 12-Hour Time Display

This contract specifies the expected presentation and behavior for each surface in the application.

---

## 1. Admin Portal Surfaces

### 1.1 Live Queue Board (`src/components/admin/LiveQueueBoard.tsx`)
- **Queue Ticket Card**: Replace `appt.appointmentTime.slice(0, 5)` with `formatTime12h(appt.appointmentTime, { locale })`.
- **Completed / No-Show List Row**: Replace `appt.appointmentTime.slice(0, 5)` with `formatTime12h(appt.appointmentTime, { locale })`.
- **Late Arrival Modal**: Replace `lateArrivalAppt.appointmentTime.slice(0, 5)` with `formatTime12h(lateArrivalAppt.appointmentTime, { locale })`.
- **Shift Working Hours Chip**: Replace `${defaults.workingHoursStart} – ${defaults.workingHoursEnd}` with `formatTimeRange12h(defaults.workingHoursStart, defaults.workingHoursEnd, { locale })`.

### 1.2 Appointments Desk Manager (`src/components/admin/AppointmentsDeskManager.tsx`)
- **Shift Working Hours Badge**: Replace `${defaults.workingHoursStart} – ${defaults.workingHoursEnd}` with `formatTimeRange12h(defaults.workingHoursStart, defaults.workingHoursEnd, { locale })`.

### 1.3 Appointments Directory Table (`src/components/admin/AppointmentsDirectory.tsx`)
- **Appointment Time Column**: Replace `appt.appointmentTime || '--:--'` with `formatTime12h(appt.appointmentTime, { locale })`.

### 1.4 Reception Slot Grid (`src/components/admin/ReceptionSlotGrid.tsx`)
- **Slot Buttons**: Use `formatTime12h(timeHHmm, { locale })`.
- **Tooltip**: Use `formatTime12h(timeHHmm, { locale })`.
- **Morning / Evening Headers**: Consistent localized 12-h labels (`1:00 م` / `1:00 PM`).

### 1.5 Quick Booking & Quick Appointment Dialogs (`QuickBookingForm.tsx`, `QuickAppointmentDialog.tsx`)
- **Selected Slot Confirmation**: Use `formatTime12h(selectedSlot, { locale })`.
- **Receipt / Result Card**: Use `formatTime12h(result.scheduledTime, { locale })`.

### 1.6 Patient Details Tab (`src/components/admin/PatientDetailsTabs.tsx`)
- **Encounter / Appointment History Time**: Replace `{appt.appointment_time || appt.encounter_time || '—'}` with `formatTime12h(appt.appointment_time || appt.encounter_time, { locale: 'ar' })`.

### 1.7 Admin Dashboard (`src/app/admin/dashboard/page.tsx`)
- **Today's Upcoming Appointments List**: Replace `appt.appointmentTime || '--:--'` with `formatTime12h(appt.appointmentTime, { locale: 'ar' })`.

### 1.8 Shift Closeout & Ops Pages (`DailyShiftCloseoutView.tsx`, `ops/page.tsx`)
- **Closeout Timestamp**: Replace `new Date(summary.closedAt).toLocaleTimeString('ar-EG')` with `formatTime12h(summary.closedAt, { locale: 'ar' })`.
- **Audit Log / Worker Heartbeat**: Consistent 12-hour formatting.

---

## 2. Patient Portal Surfaces

### 2.1 Appointment Booking Modal (`src/components/portal/AppointmentBookingModal.tsx`)
- **Slot Grid Buttons**: Slot label must render `formatTime12h(s.startTime, { locale: 'ar' })` (e.g. `2:30 م`).
- **Hold Banner**: Render `تم حجز الموعد (${formatTime12h(leasedSlotTime, { locale: 'ar' })}) مؤقتاً`.
- **Confirmation Step Summary**: Render `formatTime12h(selectedSlot?.startTime, { locale: 'ar' })`.

### 2.2 Appointments Widget (`src/components/portal/AppointmentsWidget.tsx`)
- **Active Consultation Card**: Replace `{apt.appointmentTime} ({apt.durationMinutes} دقيقة)` with `{formatTime12h(apt.appointmentTime, { locale: 'ar' })} ({apt.durationMinutes} دقيقة)`.
- **Past / Missed Consultations List**: Replace `{apt.appointmentTime}` with `formatTime12h(apt.appointmentTime, { locale: 'ar' })`.
- **Reschedule Modal Slot Buttons**: Replace `slot.startTime.split('T')[1].slice(0, 5)` with `formatTime12h(slot.startTime, { locale: 'ar' })`.

---

## 3. Communication & Notification Payloads

### 3.1 Email Notification Templates (`src/modules/notifications/templates.ts`)
- Ensure `startTime` passed into `appointment_reminder` template is formatted in 12-hour format (e.g. `formatTime12h(slotStartTime, { locale: 'ar' })`).
