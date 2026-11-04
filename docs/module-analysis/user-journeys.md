# User Journeys: Appointment Workflows

> **Module**: Appointment Management & Clinical Scheduling  
> **Audience**: Clinic Receptionists, Attending Dietitians / Doctors, Clinic Admins, Patients  

---

## Journey 1: Receptionist In-Clinic Walk-In & Scheduled Booking

```mermaid
journey
    title Receptionist In-Clinic Walk-In & Booking
    section Access
      Navigate to /admin/appointments: 5: Receptionist
      Switch to 'استمارة الحجز الكاملة' (tab=booking): 5: Receptionist
    section Form Filling
      Select existing patient or quick-create: 5: Receptionist
      Select doctor & clinical service: 5: Receptionist
      Pick time slot on interactive grid: 5: Receptionist
      Capture upfront payment or package: 5: Receptionist
    section Submission & Voucher
      Submit appointment form: 5: Receptionist
      View BookingSuccessView ticket & voucher: 5: Receptionist
      Print ticket or copy appointment ID: 4: Receptionist
    section Return to Directory
      Click 'العودة لجدول المواعيد': 4: Receptionist
      Expect new appointment in table: 1: Receptionist (Fails: Missing until Refresh)
      Click 'تحديث' (RefreshCw): 3: Receptionist (Workaround)
```

### Detailed Trace & Bottleneck
1. Receptionist opens `/admin/appointments` and clicks "استمارة الحجز الكاملة" (`activeTab = 'booking'`).
2. Fills out all patient, service, and timing fields in `QuickBookingForm`.
3. Clicks "تأكيد وتسجيل الحجز". Server action `receptionBookAppointmentAction` creates the appointment in ERPNext.
4. Form renders `BookingSuccessView` displaying the confirmed appointment code and queue token.
5. Receptionist clicks "العودة لجدول المواعيد" (`onViewDirectory`).
6. **Friction Point**: The directory displays the stale list from initial page load. The receptionist must manually click the Refresh button to verify the appointment's entry.

---

## Journey 2: Quick Booking via Header / Dialog

```mermaid
journey
    title Receptionist Quick Modal Booking
    section Launch
      Click 'حجز موعد سريع' from any admin page: 5: Receptionist
      QuickAppointmentDialog opens as modal overlay: 5: Receptionist
    section Quick Data Entry
      Enter patient name & phone (or search): 5: Receptionist
      Select slot & service: 5: Receptionist
    section Confirmation
      Submit dialog form: 5: Receptionist
      Dialog calls onAppointmentBooked callback: 5: Receptionist
      Parent triggers getAppointmentsListAction: 4: Receptionist (Today only)
      Close dialog and see updated list: 4: Receptionist
```

### Contrast with Journey 1
Unlike `QuickBookingForm`, `QuickAppointmentDialog` is linked with an `onAppointmentBooked` callback in `AppointmentsDeskManager`. However, it only re-queries `getClinicToday()`. If the receptionist booked an appointment for tomorrow or a future week, that date view does not reflect the update unless manually queried.

---

## Journey 3: Doctor / Clinical Queue Flow

```mermaid
journey
    title Doctor Examination & Attendance Flow
    section Queue Review
      Open /admin/queue (LiveQueueBoard): 5: Doctor
      Review today's registered patients: 5: Doctor
    section Lifecycle Progression
      Patient checks in at reception: 5: Receptionist (Status -> Checked In)
      Doctor admits patient to examination: 5: Doctor (Status -> In Examination)
      Doctor completes consultation: 5: Doctor (Status -> Closed)
```

### Real-Time Dependency
In this journey, the doctor in the examination room relies on knowing when a patient has checked in at reception. Currently, without SSE or auto-polling, the doctor's queue board must be manually refreshed or relied upon when an action is taken.

---

## Journey 4: Patient Self-Service Portal Booking

```mermaid
journey
    title Patient Portal Self-Service
    section Discovery
      Log into patient portal (/): 5: Patient
      View AppointmentsWidget on dashboard: 5: Patient
    section Booking
      Click 'حجز كشف جديد': 5: Patient
      Choose specialty, date, and available slot: 5: Patient
      Confirm booking: 5: Patient
    section Confirmation
      Appointment booked in ERPNext: 5: Patient
      Optimistic local update in UnifiedPortalApp: 5: Patient
      Dashboard widget displays upcoming appointment immediately: 5: Patient
```

### Contrast with Admin Desk
In the Patient Portal (`UnifiedPortalApp.tsx`), `onBooked` is explicitly handled:
```tsx
onBooked={(newApt) => {
  setPortalAppointments(prev => [newApt, ...prev]);
}}
```
This optimistic local state injection allows the patient to immediately see their new appointment on their dashboard widget, providing a superior UX compared to the admin reception desk.
