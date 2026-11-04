# Data Model: Integrated Financial Controls Across Appointments & Queue

**Feature**: Integrated Financial Controls Across Appointments Creation, Appointment Directory, and Queue Patient Card  
**Branch**: `002-financial-tab`  
**Date**: 2026-11-01  

---

## 1. Domain Entities & Schemas

### 1.1 Financial Payment Mode & Status Enums
```typescript
export type PaymentMode =
  | 'Cash'               // نقدي
  | 'Credit Card'        // فيزا / ماستركارد / POS
  | 'Card'               // فيزا / ماستركارد (alias)
  | 'Vodafone Cash'      // فودافون كاش
  | 'InstaPay'           // إنستاباي
  | 'Bank Transfer'      // تحويل بنكي
  | 'Insurance'          // تأمين طبي
  | 'Package';           // خصم من باقة / اشتراك

export type FinancialPaymentStatus =
  | 'Paid'               // مدفوع بالكامل
  | 'Partially Paid'     // مدفوع جزئياً
  | 'Unpaid'             // غير مدفوع / مستحق
  | 'Insurance'          // تحت المطالبة التأمينية
  | 'Free'               // مجاني (إعادة كشف / متابعة)
  | 'Refunded';          // مسترد
```

---

### 1.2 Appointment Financial Snapshot
Stored directly on `Patient Appointment` or calculated from snapshot fields:

```typescript
export interface AppointmentFinancialSnapshot {
  billingItemCode?: string;              // ERPNext Item Code (e.g. consult_general, inbody_test)
  billingItemName?: string;              // Human readable service item name
  serviceFeeGross: number;               // Base price (standard rate or practitioner override)
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;                 // e.g. 10 (%) or 50 (EGP)
  discountAmount: number;                // Calculated absolute discount in currency
  netAmount: number;                     // Net amount due (gross - discount)
  paidAmount: number;                    // Total amount collected so far
  remainingBalance: number;              // Net amount - paid amount (minimum 0)
  currency: 'EGP' | 'USD';
  paymentStatus: FinancialPaymentStatus;
  paymentMode?: PaymentMode;
  salesInvoiceId?: string;               // Linked ERPNext Sales Invoice (e.g. ACC-SINV-2026-00012)
  paymentEntryId?: string;               // Linked ERPNext Payment Entry (e.g. ACC-PAY-2026-00008)
  referenceNo?: string;                  // POS terminal code or InstaPay reference
  insuranceCompany?: string;             // Insurance provider name
  insurancePolicyNo?: string;            // Patient policy / member ID
  copayAmount?: number;                  // Patient direct co-payment share
  collectedAt?: string;                  // ISO 8601 string
  collectedBy?: string;                  // Staff email who collected the payment
}
```

---

### 1.3 Collect Payment Input Schema (Zod)
```typescript
import { z } from 'zod';

export const CollectAppointmentPaymentSchema = z.object({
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
});

export type CollectAppointmentPaymentInput = z.infer<typeof CollectAppointmentPaymentSchema>;
```

---

### 1.4 Patient Quick Card Summary
Aggregated domain object delivered when clicking a patient name in `LiveQueueBoard`:

```typescript
export interface PatientQuickCardData {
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
  subscriptionTier: string;              // 'free' | 'starter' | 'intensive' | 'elite' | 'vip'

  // Insurance Status
  insuranceCompany?: string;
  insurancePolicyNo?: string;
  insurancePlan?: string;

  // Active / Current Appointment in Queue
  currentAppointment: {
    id: string;
    date: string;
    time: string;
    status: 'Scheduled' | 'Checked In' | 'Closed' | 'Cancelled' | 'No-Show';
    queueSequence?: number;
    practitionerId?: string;
    practitionerName: string;
    serviceName: string;
    durationMinutes: number;
    notes?: string;
    financial: AppointmentFinancialSnapshot;
  };

  // Lifetime Financial History & Debt
  lifetimeStats: {
    totalAppointmentsCount: number;
    totalSpendEGP: number;
    outstandingBalanceEGP: number;       // Sum of all unpaid/partial balances across patient history
    hasOutstandingDebt: boolean;         // true if outstandingBalanceEGP > 0
    recentInvoices: Array<{
      name: string;
      postingDate: string;
      grandTotal: number;
      outstandingAmount: number;
      status: string;
    }>;
  };
}
```

---

## 2. State Machine & Financial Status Lifecycle

```mermaid
stateDiagram-v2
    [*] --> FormInput: Select Service in Wizard
    
    FormInput --> Unpaid: Paid Amount == 0
    FormInput --> PartiallyPaid: 0 < Paid Amount < Net Amount
    FormInput --> Paid: Paid Amount >= Net Amount
    FormInput --> Free: Net Amount == 0 (Revisit / 100% Promo)
    FormInput --> Insurance: Insurance Direct Billing

    Unpaid --> Paid: Collect Remaining Balance (Desk / Queue)
    Unpaid --> PartiallyPaid: Collect Partial Deposit
    PartiallyPaid --> Paid: Collect Remaining Balance
    
    Paid --> Refunded: Process Refund via Credit Note
    PartiallyPaid --> Refunded: Process Partial Refund
```

---

## 3. ERPNext Data Mapping

| Nutrishift Portal Field | ERPNext DocType | ERPNext Field | Notes |
|-------------------------|-----------------|---------------|-------|
| `serviceFeeGross` | `Patient Appointment` | `custom_fee_gross` | Standard catalog rate |
| `discountAmount` | `Patient Appointment` | `custom_discount_amount` | Applied discount |
| `netAmount` | `Patient Appointment` | `custom_net_amount` | Net billable |
| `paidAmount` | `Patient Appointment` | `paid_amount` | Total collected so far |
| `paymentStatus` | `Patient Appointment` | `custom_payment_status` | 'Paid', 'Unpaid', etc. |
| `paymentMode` | `Patient Appointment` | `custom_payment_mode` | 'Cash', 'Card', etc. |
| `salesInvoiceId` | `Patient Appointment` | `ref_sales_invoice` | Link to `Sales Invoice` |
| `salesInvoiceId` | `Sales Invoice` | `name` | Auto-created Sales Invoice |
| `paymentEntryId` | `Payment Entry` | `name` | docstatus=1 receipt |
| `amount` | `Payment Entry` | `paid_amount`, `received_amount` | Captured payment |
| `paymentMode` | `Payment Entry` | `mode_of_payment` | Mapped to ERPNext Mode of Payment |
