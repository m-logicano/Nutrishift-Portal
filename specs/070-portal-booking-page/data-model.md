# Data Model: 070-portal-booking-page

## 1. Domain Entities & State Structures

### Entity: `PortalBookingParams`
Represents validated URL search parameters passed to `/book`:

```typescript
export interface PortalBookingParams {
  doctor?: string;      // Practitioner ID (e.g., 'dr-mahmoud-mostafa')
  service?: string;     // Catalog Item ID (e.g., 'item-cons-01')
  date?: string;        // YYYY-MM-DD formatted date in clinic timezone
}
```

---

### Entity: `PortalBookingSessionContext`
Represents the user session resolved on the server and passed to the booking view:

```typescript
export interface PortalBookingSessionContext {
  sessionUser: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    patientId?: string;
  } | null;
  patientProfile?: {
    patientId: string;
    patientName: string;
    phone?: string;
    email?: string;
    sex?: 'Female' | 'Male';
  } | null;
}
```

---

### Entity: `PortalBookingWizardState`
Represents the client-side state machine governing the booking journey:

```typescript
export interface PortalBookingWizardState {
  // Stepper state: 1: Doctor, 2: Service, 3: Date & Slot, 4: Patient Intake, 5: Confirmation
  currentStep: 1 | 2 | 3 | 4;
  
  // Selection
  practitionerId: string;
  selectedServiceId: string | null;
  selectedDate: string; // YYYY-MM-DD
  selectedSlot: string | null; // HH:mm:ss
  
  // Intake Form
  patientName: string;
  phone: string;
  email: string;
  sex: 'Female' | 'Male';
  notes: string;
  isBookingForOther: boolean;
  
  // UI & Network State
  isSubmitting: boolean;
  error: string | null;
  successData: PublicBookingSuccessState | null;
}

export type PublicBookingSuccessState = PublicBookingSuccess & {
  patientId?: string;
  patientPhone?: string;
  assessmentUrl?: string;
  assessmentDispatchStatus?: DispatchStatus;
};
```

---

## 2. Validation Invariants & Rules

1. **Doctor Selection Invariant**:
   - `practitionerId` must match an active practitioner in `defaults.activePractitioners`.
   - If the practitioner is inactive or absent, the state automatically falls back loud to the first active practitioner.

2. **Date Invariant**:
   - `selectedDate` cannot be in the past (must be `>= getClinicToday()`).
   - Must conform strictly to `YYYY-MM-DD` format anchored in Cairo local time (`Africa/Cairo`).

3. **Slot Invariant**:
   - `selectedSlot` must be an available slot verified via `getPublicAvailableSlotsAction`.
   - Slot lease must be acquired via `acquirePublicSlotLeaseAction` before final submission.

4. **Patient Intake Invariant**:
   - `patientName`: Required, min 3 characters, max 100 characters.
   - `phone`: Required, valid Egyptian phone (starts with 010, 011, 012, 015) or valid E.164 international format.
   - `email`: Optional, must pass standard RFC 5322 regex if provided.
   - `sex`: Required, `'Female' | 'Male'`.

---

## 3. State Transitions

```mermaid
stateDiagram-v2
  [*] --> Step1_Doctor: User opens /book
  Step1_Doctor --> Step2_Service: Doctor Selected
  Step2_Service --> Step3_Slot: Service Selected
  Step2_Service --> Step1_Doctor: Back Clicked
  Step3_Slot --> Step4_Intake: Slot Selected & Leased
  Step3_Slot --> Step2_Service: Back Clicked
  Step4_Intake --> Step5_Success: Submission Success (publicBookAppointmentAction)
  Step4_Intake --> Step3_Slot: Back Clicked
  Step5_Success --> Step1_Doctor: "Book Another Appointment" Clicked
```
