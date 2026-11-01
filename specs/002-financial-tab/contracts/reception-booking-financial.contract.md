# Contract: Reception Booking Financial Extension

**Module**: `@/actions/admin`  
**Endpoint / Action**: `receptionBookAppointmentAction`  
**Type**: Server Action (`'use server'`)  
**Auth Guard**: `requireStaff('admin', 'receptionist')`  

---

## 1. Request Contract Extension

Extended properties added to `ReceptionBookingInput`:

```typescript
export interface ReceptionBookingFinancialInput {
  patientId: string;
  patientName: string;
  patientEmail?: string;
  practitionerId: string;
  catalogItemId: string;
  appointmentDate: string;               // YYYY-MM-DD
  slotStartTime: string;                 // HH:mm
  currency?: 'EGP' | 'USD';
  notes?: string;

  // New Financial Properties
  discountType?: 'none' | 'percent' | 'fixed';
  discountValue?: number;                // e.g. 10 (%) or 50 (EGP)
  paymentStatus?: 'Paid' | 'Partially Paid' | 'Unpaid' | 'Insurance' | 'Free';
  paymentMode?: 'Cash' | 'Card' | 'Vodafone Cash' | 'InstaPay' | 'Bank Transfer' | 'Insurance';
  paidAmount?: number;                   // Amount collected right now at booking
  isInsuranceCovered?: boolean;
  coPayAmount?: number;                  // Co-pay required from insured patient
}
```

---

## 2. Response Contract Extension

```typescript
export interface ReceptionBookingSuccessResponse {
  success: true;
  appointmentId: string;
  patientId: string;
  queueToken: number;
  serviceName: string;
  scheduledTime: string;

  // Extended Financial Snapshot Returned
  financial: {
    serviceFeeGross: number;
    discountAmount: number;
    netAmount: number;
    paidAmount: number;
    remainingBalance: number;
    currency: string;
    paymentStatus: string;
    paymentMode?: string;
    salesInvoiceId?: string;
    paymentEntryId?: string;
  };
}
```
