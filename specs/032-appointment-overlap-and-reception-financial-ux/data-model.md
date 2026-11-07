# Data Model: 032 - Appointment Overlap Resolution & Reception Financial UX

## 1. ERPNext Entities & Linkages

### A. Appointment Type
Standard Frappe Healthcare DocType representing categories and default durations.

```typescript
export interface ERPNextAppointmentType {
  name: string;
  appointment_type: string;
  allow_booking_for: 'Practitioner' | 'Department' | 'Service Unit';
  default_duration: number; // Duration in minutes enforced by Frappe validate()
}
```

### B. Patient Appointment Overlap Fields
Standard fields evaluated by Frappe Healthcare:

```typescript
export interface ERPNextPatientAppointmentPayload {
  company: string;
  patient: string;
  patient_name?: string;
  appointment_for: 'Practitioner';
  practitioner: string; // Canonical Healthcare Practitioner name
  practitioner_name?: string;
  department?: string;
  appointment_date: string; // YYYY-MM-DD
  appointment_time: string; // HH:mm:ss
  duration: number; // in minutes
  custom_duration_minutes: number;
  appointment_type: string; // Matched to exact default_duration
  status: 'Open' | 'Scheduled' | 'Closed' | 'Cancelled';
  service_unit?: string;
  paid_amount?: number;
  custom_price_snapshot?: string;
  notes?: string;
  position_in_queue?: number;
  custom_confirmation_status?: string;
}
```

---

## 2. In-Memory / Cache Model

### Appointment Type Duration Cache
To minimize ERPNext round-trips when booking appointments with custom durations:

```typescript
// Memory map of duration to ERPNext Appointment Type name
const APPOINTMENT_TYPE_CACHE: Map<number, string> = new Map([
  [30, 'Nutrition Consultation'],
]);
```
- For any duration $D$, if $D == 30$, return `'Nutrition Consultation'`.
- If $D \neq 30$, resolve `'Nutrition Consultation - ${D}m'`. If not in cache or ERPNext, auto-provision via ERPNext REST API:
  - `POST /api/resource/Appointment Type`
  - Payload: `{ "appointment_type": "Nutrition Consultation - ${D}m", "allow_booking_for": "Practitioner", "default_duration": D }`
  - Store in cache.

---

## 3. UI State Models in FinancialPaymentControl

```typescript
export type DiscountType = 'none' | 'percent' | 'fixed';

export interface DiscountControlState {
  type: DiscountType;
  value: number;
}
```
Visual Presentation:
- `none`: Badge "بدون خصم" with subtle neutral outline.
- `percent`: Pill with `%` icon, "نسبة مئوية".
- `fixed`: Pill with Coin icon, "مبلغ ثابت".
