# Business Logic: Appointment Lifecycle & Booking Subsystem

> **Module**: `src/modules/appointments/`  
> **Relevant Actions**: `src/actions/admin.ts`, `src/actions/appointments.ts`  
> **Relevant UI**: `QuickBookingForm.tsx`, `QuickAppointmentDialog.tsx`, `BookingSuccessView.tsx`  

---

## 1. Domain Lifecycle & State Machine

The clinic appointment lifecycle is modeled as a deterministic state machine strictly aligned with ERPNext Healthcare and Nutrishift clinic desk conventions:

```mermaid
stateDiagram-v2
    [*] --> Scheduled: Registered / Booked (Open)
    Scheduled --> Checked_In: Patient arrives at clinic (Check-in)
    Checked_In --> In_Examination: Attending doctor admits patient
    In_Examination --> Closed: Examination completed & encounter finalized
    
    Scheduled --> Cancelled: Cancelled before check-in
    Scheduled --> No_Show: Patient failed to show up
    Checked_In --> Cancelled: Patient leaves before examination
```

### Valid Transition Matrix

| Current Status | Allowed Next Statuses | Action / Trigger | Responsible Role |
|---|---|---|---|
| `Scheduled` / `Open` | `Checked In`, `Cancelled`, `No Show` | Reception desk check-in button or cancel modal | Receptionist, Admin |
| `Checked In` | `In Examination`, `Cancelled`, `No Show` | Doctor cockpit / admission button | Doctor, Nurse, Admin |
| `In Examination` | `Closed` | "إنهاء الكشف" (Close encounter) | Doctor |
| `Closed` | Terminal | Cannot be reopened | System |
| `Cancelled` / `No Show` | Terminal | Can be re-booked as a new appointment | System |

---

## 2. Booking Workflows & Registration Mechanics

Appointments can be generated through three distinct entry points:

### A. Reception Desk Full Booking (`QuickBookingForm.tsx`)
- Located at `/admin/appointments?tab=booking`.
- Offers complete wizard:
  1. Patient selection via `PatientSearchCombobox` or instant creation via `QuickPatientCreateDialog`.
  2. Practitioner selection with automatic clinical catalog filtering.
  3. Multi-service and add-on selection (`allServiceLines`).
  4. Package entitlement auto-detection (`patientEntitlements`).
  5. Interactive visual slot selection (`ReceptionSlotGrid`) backed by live slot collision checks.
  6. Financial snapshot capture and upfront collection (`FinancialPaymentControl`).
- On submission, executes `receptionBookAppointmentAction()`.
- On success, transitions view to `BookingSuccessView` alone (rendering a full-size voucher with printable ticket, 1-click ID copy, and quick reschedule/cancel controls).

### B. Reception Desk Modal (`QuickAppointmentDialog.tsx`)
- Accessible from any administrative screen via the global header or directory CTA ("حجز موعد سريع").
- Includes inline patient creation and slot selection in an overlay dialog.
- Emits `onAppointmentBooked(successData)` callback to the parent component upon completion.

### C. Patient Portal Self-Service (`AppointmentBookingModal.tsx`)
- Accessible from the authenticated patient portal (`src/components/portal/UnifiedPortalApp.tsx`).
- Executes `bookAppointmentAction()`, with patient ID derived strictly from the verified session token.

---

## 3. Server-Side Execution Pipeline (`bookAppointment`)

The core domain service `src/modules/appointments/application/book-appointment.action.ts` follows a 16-step transaction pipeline:

```mermaid
sequenceDiagram
    autonumber
    participant UI as QuickBookingForm
    participant Action as receptionBookAppointmentAction
    participant Core as bookAppointment
    participant Redis as Redis (6379)
    participant ERP as ERPNext (Healthcare)
    participant NextCache as Next.js Cache

    UI->>Action: Submit Booking Payload
    Action->>Core: Validate with BookAppointmentInputSchema
    Core->>Redis: acquireSlotHold(practitionerId, date, slot) [NX Lock]
    alt Slot is already held/booked
        Redis-->>Core: Lock Denied
        Core-->>Action: Throw SlotUnavailableError
        Action-->>UI: Return { success: false, error: 'الموعد محجوز مسبقاً' }
    end
    Core->>Redis: nextBookingSequence(practitionerId, date) [Atomic INCR]
    Core->>ERP: POST /api/resource/Patient Appointment
    ERP-->>Core: 200 OK (Appointment Created: name)
    Core->>Redis: releaseSlotHold(...)
    Core->>NextCache: revalidateTag('doctype-appointment')
    Core->>NextCache: revalidateTag('patient-{id}')
    Action->>NextCache: revalidatePath('/admin/appointments')
    Action->>NextCache: revalidatePath('/admin/dashboard')
    Action-->>UI: Return { success: true, appointmentId, queueToken, ... }
```

### Critical Safeguards
1. **Concurrency Lock (Redis NX)**: Slots are locked for 90 seconds during selection to prevent race conditions between simultaneous receptionist bookings and online patient reservations.
2. **Atomic Queue Numbering (`nextBookingSequence`)**: Guarantees gapless, monotonically increasing daily queue tokens per doctor without race hazards.
3. **Price Snapshot Immutability**: Full pricing breakdowns (`custom_price_snapshot`) are serialized at creation time, immunizing existing bookings against future catalog price alterations.
