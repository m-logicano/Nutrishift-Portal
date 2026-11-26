# Data Model & Domain Entities: 074-manual-payment-clinic-confirmation

**Feature Branch**: `074-manual-payment-clinic-confirmation`  
**Date**: 2026-11-15  
**Domain**: Public Booking Confirmation & Dynamic Manual Payment Verification

---

## 1. Domain Entities & Schemas

### 1.1 `ManualPaymentChannel`
Represents an administrative configuration of an acceptable manual payment method for Egyptian clinic bookings.

```typescript
export const ManualPaymentChannelTypeSchema = z.enum([
  'instapay',
  'vodafone_cash',
  'bank_transfer',
  'smart_wallet',
]);
export type ManualPaymentChannelType = z.infer<typeof ManualPaymentChannelTypeSchema>;

export const ManualPaymentChannelSchema = z.object({
  id: z.string().min(1),                          // e.g. 'instapay', 'vodafone_cash_main', 'cib_business'
  type: ManualPaymentChannelTypeSchema,          // 'instapay' | 'vodafone_cash' | 'bank_transfer' | 'smart_wallet'
  nameAr: z.string().min(1),                     // e.g. 'إنستاباي (InstaPay)'
  nameEn: z.string().min(1),                     // e.g. 'InstaPay'
  accountIdentifier: z.string().min(1),          // e.g. 'nutrishift@instapay' or '01062088820' or IBAN
  accountHolderName: z.string().min(1),          // e.g. 'عيادات نوتري شفت التخصصية'
  instructionsAr: z.string().min(1),             // Localized Arabic guidance for the transfer
  instructionsEn: z.string().min(1),             // Localized English guidance for the transfer
  qrCodeUrl: z.string().optional(),              // Optional QR code image URL for scanning
  active: z.boolean().default(true),             // Toggled on/off by clinic admin
  displayOrder: z.number().int().default(1),     // Visual sort order in patient modal
});
export type ManualPaymentChannel = z.infer<typeof ManualPaymentChannelSchema>;
```

### 1.2 `ManualPaymentSettings`
Nested within `ClinicDefaults` (`src/modules/admin/clinic-settings.ts`):

```typescript
export const ManualPaymentSettingsSchema = z.object({
  enabled: z.boolean().default(true),            // Master toggle for advance manual payments
  channels: z.array(ManualPaymentChannelSchema).default([]),
});
export type ManualPaymentSettings = z.infer<typeof ManualPaymentSettingsSchema>;
```

### 1.3 `AppointmentPaymentProof`
The submitted proof of payment submitted by the patient to prove certainty and request immediate clinic confirmation.

```typescript
export const AppointmentPaymentProofStatusSchema = z.enum([
  'pending_review', // Submitted by patient, awaiting receptionist audit
  'verified',       // Audited & approved by receptionist -> Appointment marked Paid & Confirmed
  'rejected',       // Rejected by receptionist (e.g. invalid transaction code)
]);
export type AppointmentPaymentProofStatus = z.infer<typeof AppointmentPaymentProofStatusSchema>;

export const AppointmentPaymentProofSchema = z.object({
  proofId: z.string().min(1),                    // Unique ID: `PROOF-{appointmentId}-{timestamp}`
  appointmentId: z.string().min(1),              // Linked ERPNext Patient Appointment name
  patientId: z.string().min(1),                  // Linked ERPNext Patient name (Aggregate Root for contact details)
  patientName: z.string().min(1),
  patientPhone: z.string().default(''),          // Resolved from linked Patient (not an appointment property)
  channelId: z.string().min(1),                  // Selected ManualPaymentChannel id
  channelType: ManualPaymentChannelTypeSchema,
  accountIdentifier: z.string().min(1),          // Account transferred to
  transactionRef: z.string().min(2),             // User-provided reference number / transfer ID
  senderPhone: z.string().optional(),            // For Vodafone Cash / wallet transfers
  amount: z.number().positive(),                 // Consultation fee paid
  currency: z.literal('EGP').default('EGP'),
  receiptImageUrl: z.string().url().optional(),  // Optional screenshot upload
  notes: z.string().optional(),
  status: AppointmentPaymentProofStatusSchema.default('pending_review'),
  submittedAt: z.string().datetime(),            // ISO timestamp
  reviewedAt: z.string().datetime().optional(),
  reviewedBy: z.string().optional(),             // Receptionist email/username
  rejectionReason: z.string().optional(),
});
export type AppointmentPaymentProof = z.infer<typeof AppointmentPaymentProofSchema>;

/**
 * 1.4 Patient Profile Sync & Divergence Tracking
 * Evaluates whether provided transaction contact info differs from permanent Patient record.
 */
export const PatientProfileSyncProposalSchema = z.object({
  patientId: z.string().min(1),
  currentMobile: z.string().optional().nullable(),
  proposedMobile: z.string().min(8),
  divergenceDetected: z.boolean(),
  requiresConfirmation: z.boolean(),
});
export type PatientProfileSyncProposal = z.infer<typeof PatientProfileSyncProposalSchema>;
```

---

## 2. State Machine & Transitions

```mermaid
stateDiagram-v2
    [*] --> Booked_PendingConfirmation: Patient Books on /book
    
    state Booked_PendingConfirmation {
        [*] --> Unconfirmed_NoPayment
        Unconfirmed_NoPayment: confirmationStatus = Unconfirmed
        Unconfirmed_NoPayment: paymentStatus = Unpaid
        Unconfirmed_NoPayment: UI = "بانتظار تأكيد العيادة"
    }

    Booked_PendingConfirmation --> Proof_Submitted: Patient Submits Advance Payment Proof (InstaPay/Wallet)
    
    state Proof_Submitted {
        [*] --> Awaiting_Reception_Review
        Awaiting_Reception_Review: confirmationStatus = Unconfirmed
        Awaiting_Reception_Review: paymentStatus = Unpaid (Proof Pending)
        Awaiting_Reception_Review: Redis Key = appointment:payment-proof:{id}
        Awaiting_Reception_Review: UI = "قيد تدقيق التحويل المالي"
    }

    Proof_Submitted --> Confirmed_And_Paid: Reception Verifies & Approves Proof
    Proof_Submitted --> Booked_PendingConfirmation: Reception Rejects Proof (Invalid Ref)
    
    Booked_PendingConfirmation --> Confirmed_Verbal: Reception Calls & Confirms Verbally (Cash on Arrival)
    
    state Confirmed_And_Paid {
        [*] --> Confirmed_Paid
        Confirmed_Paid: confirmationStatus = Confirmed
        Confirmed_Paid: paymentStatus = Paid
        Confirmed_Paid: Sales Invoice & Payment Entry created in ERPNext
        Confirmed_Paid: WhatsApp Confirmation dispatched
    }

    state Confirmed_Verbal {
        [*] --> Confirmed_Unpaid
        Confirmed_Unpaid: confirmationStatus = Confirmed
        Confirmed_Unpaid: paymentStatus = Unpaid
        Confirmed_Unpaid: Cash collection scheduled at reception desk
    }
```

---

## 3. Storage Architecture & Redis Invariants

### 3.1 Redis Keys
| Key Pattern | Type | TTL | Purpose |
|---|---|---|---|
| `appointment:payment-proof:{appointmentId}` | String (JSON) | 30 days (2,592,000s) | Fast retrieval of payment proof details for a specific appointment |
| `appointments:pending-payment-proofs` | Set (`sadd`/`srem`) | Persistent / No TTL | Global index of appointments currently awaiting reception payment verification |
| `idempotency:payment-proof:{appointmentId}` | String | 30s | NX lock preventing concurrent double submission of payment proofs |

### 3.2 ERPNext Entity Projections
When an appointment is verified and confirmed via `verifyAppointmentPaymentProofAction`:
1. **Patient Appointment**:
   - `custom_confirmation_status`: `'Confirmed'`
   - `custom_payment_status`: `'Paid'`
   - `custom_payment_mode`: Mapped from channel type (`'InstaPay'`, `'Vodafone Cash'`, `'Bank Transfer'`)
   - `paid_amount`: Approved amount (e.g. 500 EGP)
   - `notes`: Appends `[Approved Payment: {channel} Ref: {transactionRef}]`
2. **Sales Invoice & Payment Entry**:
   - Generated via existing accounting gateway (`createSalesInvoiceAndPaymentEntry`), debiting the appropriate clearing account (`1230 - InstaPay Clearing Account - NS`, `1240 - Vodafone Cash Clearing Account - NS`, or `Bank Account`).