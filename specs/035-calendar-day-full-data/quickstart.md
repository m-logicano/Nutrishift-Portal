# Quickstart Validation: Full Day Schedule & Complete Appointment Details on Calendar Day Click

**Feature**: `035-calendar-day-full-data`  
**Target URL**: `http://localhost:3001/admin/appointments?tab=calendar`  

---

## 1. Prerequisites

- Next.js development server running (`pnpm dev` or active on port 3001).
- Browser or Chrome DevTools MCP navigated to `/admin/appointments?tab=calendar`.

---

## 2. Validation Scenarios

### Scenario 1: Comprehensive Appointment Card Data Display
1. Navigate to `http://localhost:3001/admin/appointments?tab=calendar`.
2. Click on a day card with existing appointments (e.g., today's date).
3. **Verify**:
   - The Day Inspector opens and auto-scrolls into clear view.
   - Each appointment card displays:
     - Patient name and MRN ID.
     - Clickable phone number with phone (`tel:`) and WhatsApp icons.
     - Doctor name and specialty.
     - Service type and formatted 12-hour appointment time.
     - Payment badge showing status (`مدفوع`, `غير مدفوع`, etc.) and amount (`ج.م`).
     - Notes box if notes exist on the appointment.
     - Queue sequence and check-in timing if checked in.

### Scenario 2: Multi-Doctor Schedule Inspection Within Day
1. In the Day Inspector, locate the doctor filter bar.
2. Click `الكل (جميع الأطباء)`.
3. **Verify**:
   - All appointments for all active doctors on that date are rendered.
   - Total count badge updates dynamically.
   - Each card displays the respective doctor's name.

### Scenario 3: Front-Desk Actions & Status Changes
1. Find an appointment with status `Scheduled`.
2. Click `تسجيل حضور` (Check In).
3. **Verify**:
   - Card immediately updates to `بالعيادة` (`Checked In`) with an amber status badge.
   - An alert/notice confirms the check-in.
4. Click the confirmation toggle (`قيد التأكيد` -> `تأكيد`).
5. **Verify**:
   - Confirmation badge updates to `مؤكد ✓`.

### Scenario 4: Deep-Link to Full Appointments Directory
1. In the Day Inspector header, click `عرض في سجل المواعيد الكامل` (View in Directory).
2. **Verify**:
   - The portal seamlessly switches to the `directory` tab.
   - The directory filter is pre-set to the clicked date, showing the complete tabular view for that day.

---

## 3. Automated Verification Commands

```bash
# TypeScript verification
pnpm type-check

# Unit & contract tests
pnpm test test/appointments-calendar-view.test.tsx test/appointments-calendar-modern.test.ts

# Full gate
pnpm lint && pnpm type-check && pnpm test
```
