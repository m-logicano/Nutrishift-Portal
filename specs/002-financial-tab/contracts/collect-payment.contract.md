# Contract: Collect Appointment Payment Action

**Module**: `@/actions/admin`  
**Endpoint / Action**: `collectAppointmentPaymentAction`  
**Type**: Server Action (`'use server'`)  
**Auth Guard**: `requireStaff('admin', 'receptionist')`  

---

## 1. Request Contract

```typescript
export interface CollectPaymentRequest {
  appointmentId: string;                 // e.g. "APT-2026-00042"
  patientId: string;                     // e.g. "PAT-00012"
  amount: number;                        // Collected payment amount in EGP (must be > 0)
  paymentMode: 'Cash' | 'Credit Card' | 'Card' | 'Vodafone Cash' | 'InstaPay' | 'Bank Transfer' | 'Insurance' | 'Package';
  referenceNumber?: string;              // Optional POS receipt code or InstaPay transaction ref
  notes?: string;                        // Optional receptionist notes
  insuranceCompany?: string;
  insurancePolicyNo?: string;
  copayAmount?: number;
}
```

### Zod Validation Schema
```typescript
export const CollectPaymentRequestSchema = z.object({
  appointmentId: z.string().min(1, 'معرّف الموعد مطلوب'),
  patientId: z.string().min(1, 'معرّف المريض مطلوب'),
  amount: z.number().positive('مبلغ التحصيل يجب أن يكون أكبر من صفر'),
  paymentMode: z.enum([
    'Cash',
    'Credit Card',
    'Card',
    'Vodafone Cash',
    'InstaPay',
    'Bank Transfer',
    'Insurance',
    'Package',
  ]),
  referenceNumber: z.string().max(100).optional(),
  notes: z.string().max(250).optional(),
  insuranceCompany: z.string().optional(),
  insurancePolicyNo: z.string().optional(),
  copayAmount: z.number().optional(),
});
```

---

## 2. Response Contract

### Success Response
```typescript
export interface CollectPaymentSuccessResponse {
  success: true;
  appointmentId: string;
  paymentEntryId: string;                // ERPNext Payment Entry document name
  salesInvoiceId?: string;               // ERPNext Sales Invoice document name
  previousPaidAmount: number;
  newPaidAmount: number;
  remainingBalance: number;
  paymentStatus: 'Paid' | 'Partially Paid';
  collectedAt: string;                   // ISO 8601
}
```

### Failure Response
```typescript
export interface CollectPaymentErrorResponse {
  success: false;
  error: string;                         // User-facing localized error message
  code?: 'UNAUTHORIZED' | 'IDEMPOTENCY_LOCKED' | 'NOT_FOUND' | 'ERPNEXT_ERROR';
}
```

---

## 3. Execution Flow & Side Effects

1. **Auth Guard**: Verify actor has `admin` or `receptionist` role.
2. **Idempotency**: Acquire Redis lock `payment:${appointmentId}:${amount}:${paymentMode}` with 10s TTL.
3. **Fetch Appointment**: Retrieve current appointment and associated customer from ERPNext.
4. **Sales Invoice Guarantee**: Ensure Sales Invoice exists in ERPNext; create if not already generated.
5. **Payment Entry Post**: Post `Payment Entry` (docstatus=1) to ERPNext.
6. **Update Appointment Record**:
   - `paid_amount = current_paid + amount`
   - `custom_payment_status = (paid_amount >= net_amount) ? 'Paid' : 'Partially Paid'`
   - `custom_payment_mode = paymentMode`
7. **Cache Invalidation**:
   - `revalidateTag('doctype-appointment')`
   - `revalidateTag('doctype-sales_invoice')`
   - `revalidatePath('/admin/appointments')`
   - `revalidatePath('/admin/queue')`
8. **Audit Logging**: Write audit log to Redis via `logAudit`.
9. **Return**: JSON payload matching `CollectPaymentSuccessResponse`.
