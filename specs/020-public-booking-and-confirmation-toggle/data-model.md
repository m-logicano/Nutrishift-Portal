# Phase 1: Data Model & Schema Specifications

**Feature**: `020-public-booking-and-confirmation-toggle`  
**Status**: Completed  

---

## 1. Domain Types & Zod Schemas

### 1.1 Public Booking Input Schema (`PublicBookingInputSchema`)
```typescript
import { z } from 'zod';

export const PublicBookingInputSchema = z.object({
  patientName: z
    .string()
    .min(2, 'الاسم يجب أن يحتوي على حرفين على الأقل')
    .max(100, 'الاسم طويل جداً'),
  phone: z
    .string()
    .min(10, 'رقم الهاتف غير صحيح')
    .max(20, 'رقم الهاتف غير صحيح')
    .regex(/^(\+?20|0)?1[0125][0-9]{8}$/, 'رقم الهاتف المحمول المصري غير صحيح'),
  email: z.string().email('صيغة البريد الإلكتروني غير صحيحة').optional().or(z.literal('')),
  sex: z.enum(['Female', 'Male']).default('Female'),
  practitionerId: z.string().min(1, 'يرجى اختيار الطبيب'),
  catalogItemId: z.string().min(1, 'يرجى اختيار نوع الاستشارة'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ غير صحيح'),
  slotStartTime: z.string().regex(/^\d{2}:\d{2}$/, 'وقت غير صحيح'),
  notes: z.string().max(500, 'الملاحظات يجب ألا تتجاوز 500 حرف').optional(),
});

export type PublicBookingInput = z.infer<typeof PublicBookingInputSchema>;
```

### 1.2 Public Booking Confirmation Output (`PublicBookingSuccess`)
```typescript
export interface PublicBookingSuccess {
  success: true;
  appointmentId: string;           // ERPNext ID e.g. "HR-APP-2026-00045"
  queueToken: number;              // Booking queue token e.g. 14
  patientId: string;               // ERPNext Patient ID e.g. "PAT-00389"
  patientName: string;
  patientPhone: string;
  practitionerId: string;
  practitionerName: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  appointmentDate: string;         // "YYYY-MM-DD"
  slotStartTime: string;           // "HH:mm"
  formattedTime12h: string;        // "10:00 ص"
  confirmationStatus: 'Unconfirmed';
  notes?: string;
}

export interface PublicBookingError {
  success: false;
  error: string;
}

export type PublicBookingActionResult = PublicBookingSuccess | PublicBookingError;
```

### 1.3 Reception Booking Input Update (`ReceptionBookingInput`)
```typescript
export interface ReceptionBookingInput {
  patientId: string;
  patientName: string;
  patientEmail: string;
  practitionerId: string;
  catalogItemId?: string;
  services?: BookingServiceLine[];
  appointmentDate: string;
  slotStartTime: string;
  currency?: 'EGP' | 'USD';
  packageSubscriptionId?: string;
  notes?: string;
  financialSnapshot?: AppointmentFinancialSnapshot;
  // New Confirmation Toggle:
  isConfirmed?: boolean;           // true by default
}
```

### 1.4 Book Appointment Input Schema Update (`BookAppointmentInputSchema`)
```typescript
export const BookAppointmentInputSchema = z
  .object({
    practitionerId: z.string().min(1).max(140),
    services: z.array(BookingServiceLineSchema).min(1).optional(),
    catalogItemId: z.string().min(1).max(140).optional(),
    patientId: z.string().max(140).optional(),
    appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    slotStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    currency: z.enum(['EGP', 'USD']).default('EGP'),
    packageSubscriptionId: z.string().optional(),
    notes: z.string().max(500).optional(),
    // New confirmation status persistence:
    custom_confirmation_status: z
      .enum(['Confirmed', 'Unconfirmed', 'Declined'])
      .optional()
      .default('Unconfirmed'),
  })
  .refine(
    (data) => (data.services && data.services.length > 0) || Boolean(data.catalogItemId),
    {
      message: 'Either services or catalogItemId must be provided',
    }
  );
```
