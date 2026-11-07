# Phase 1 Data Model: Full Day Schedule & Complete Appointment Details

**Feature**: `035-calendar-day-full-data`  
**Date**: 2026-11-07  

---

## 1. Entities & Types

### 1.1 `AppointmentsCalendarViewProps` (Updated Contract)

```typescript
export interface AppointmentsCalendarViewProps {
  defaults: ClinicDefaults;
  locale?: 'ar' | 'en';
  onStartVisit?: (appointmentId: string) => void;
  onBookNewClick?: (date?: string, practitionerId?: string) => void;
  /** Deep-link navigation to switch to Appointments Directory filtered to this date */
  onSwitchToDirectory?: (targetDate: string) => void;
}
```

### 1.2 `DayInspectorState` (Internal Component State)

```typescript
export interface DayInspectorState {
  /** The ISO date selected ('YYYY-MM-DD') */
  selectedDate: string | null;
  /** All appointments returned from server for that entire date */
  appointments: TodayAppointmentItem[];
  /** Doctor filter within the day: 'all' or specific practitionerId */
  doctorFilter: string;
  /** Status filter chip: 'all' | 'Scheduled' | 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show' */
  statusFilter: DayAppointmentFilter;
  /** Loading indicator */
  isLoading: boolean;
  /** Error message if fetch failed */
  errorMessage: string | null;
  /** Transient status/confirmation action notifications */
  actionNotice: {
    message: string;
    type: 'success' | 'error';
  } | null;
}
```

### 1.3 `TodayAppointmentItem` (Complete Operational View)

The Day Inspector consumes the full domain entity defined in `@/modules/admin/appointment-desk`:

| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `string` | Unique appointment ID (e.g. `APP-2026-00042`) |
| `patientId` | `string` | Patient Medical Record Number / ID |
| `patientName` | `string` | Full patient name |
| `patientPhone` | `string?` | Contact number for telephone and WhatsApp links |
| `practitionerId` | `string?` | Doctor ID |
| `practitionerName` | `string` | Doctor display name |
| `appointmentDate` | `string` | Date (`YYYY-MM-DD`) |
| `appointmentTime` | `string` | Time (`HH:mm:ss`) |
| `status` | `string` | Lifecycle status (`Scheduled`, `Checked In`, `In Examination`, `Closed`, `Cancelled`, `No-Show`) |
| `confirmationStatus` | `ConfirmationStatus?` | `Confirmed` or `Unconfirmed` |
| `billingItem` | `string?` | Service item name |
| `appointmentType` | `string?` | Appointment type description |
| `paymentStatus` | `FinancialPaymentStatus?` | `Paid`, `Unpaid`, `Partially Paid`, `Insurance`, `Free` |
| `paymentMode` | `PaymentMode?` | `Cash`, `Card`, `Vodafone Cash`, `Bank Transfer` |
| `grossFee` | `number?` | Total fee before discount |
| `discountAmount` | `number?` | Total applied discount |
| `netAmount` | `number?` | Final billable amount |
| `paidAmount` | `number?` | Amount collected so far |
| `notes` | `string?` | Clinical or administrative notes |
| `queueSequence` | `number?` | Ticket sequence number |
| `checkInTimestamp` | `string?` | Actual arrival time |
| `slotAfterDelay` | `string?` | Shifted time if practitioner delay is active |

---

## 2. Validation & Business Rules

1. **Zero Data Masking**: Every appointment returned by `getAppointmentsListAction({ date: selectedDayDate })` must be displayed with all populated fields. If phone, notes, or payment info exists, it must be rendered.
2. **Optimistic Updates**: When clicking `تسجيل حضور` (Check In) or `تأكيد الموعد` (Confirm), the component optimistically updates the local item state and rolls back with an alert only if the server action fails.
3. **Doctor Scope Defaulting**: When the Day Inspector opens, its inner doctor filter defaults to `all` if the top selector is all, or to `selectedDoctorId`, allowing the user to seamlessly click `الكل (جميع الأطباء)` to view everyone.
