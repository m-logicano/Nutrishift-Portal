# Contract: Patient Quick Card Query Action

**Module**: `@/actions/admin`  
**Endpoint / Action**: `getPatientQuickCardDataAction`  
**Type**: Server Action (`'use server'`)  
**Auth Guard**: `requireStaff('admin', 'receptionist', 'doctor', 'nurse')`  

---

## 1. Request Contract

```typescript
export interface PatientQuickCardRequest {
  patientId: string;                     // e.g. "PAT-00012"
  appointmentId: string;                 // e.g. "APT-2026-00042"
}
```

### Zod Validation Schema
```typescript
export const PatientQuickCardRequestSchema = z.object({
  patientId: z.string().min(1, 'معرّف المريض مطلوب'),
  appointmentId: z.string().min(1, 'معرّف الموعد مطلوب'),
});
```

---

## 2. Response Contract

### Success Response
```typescript
export interface PatientQuickCardSuccessResponse {
  success: true;
  data: {
    // Identity & Contact
    patientId: string;
    patientName: string;
    phone?: string;
    email?: string;
    sex?: 'Male' | 'Female' | 'Other';
    dob?: string;
    age?: number;
    country?: string;
    governorate?: string;
    city?: string;
    subscriptionTier: string;
    insuranceCompany?: string;
    insurancePolicyNo?: string;

    // Current Appointment in Queue
    currentAppointment: {
      id: string;
      date: string;
      time: string;
      status: string;
      queueSequence?: number;
      practitionerName: string;
      serviceName: string;
      durationMinutes: number;
      notes?: string;
      financial: {
        serviceFeeGross: number;
        discountAmount: number;
        netAmount: number;
        paidAmount: number;
        remainingBalance: number;
        currency: 'EGP' | 'USD';
        paymentStatus: 'Paid' | 'Partially Paid' | 'Unpaid' | 'Insurance' | 'Free';
        paymentMode?: string;
        salesInvoiceId?: string;
      };
    };

    // Lifetime Stats & Previous Debt
    lifetimeStats: {
      totalAppointmentsCount: number;
      totalSpendEGP: number;
      outstandingBalanceEGP: number;
      hasOutstandingDebt: boolean;
      recentInvoices: Array<{
        name: string;
        postingDate: string;
        grandTotal: number;
        outstandingAmount: number;
        status: string;
      }>;
    };
  };
}
```

### Failure Response
```typescript
export interface PatientQuickCardErrorResponse {
  success: false;
  error: string;
}
```
