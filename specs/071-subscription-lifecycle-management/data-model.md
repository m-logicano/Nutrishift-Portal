# Data Model & State Architecture: Subscription Lifecycle

**Feature**: `071-subscription-lifecycle-management`  
**Date**: 2026-11-15  

---

## 1. Domain Entities & Type Definitions

```mermaid
classDiagram
    class SubscriptionTelemetry {
        +PlanTier tier
        +SubscriptionStatus status
        +string startDate
        +string expiresAt
        +number daysRemaining
        +boolean isExpiringSoon
        +number dailyAiTokensTotal
        +number dailyAiTokensUsed
        +number monthlyConsultationsTotal
        +number monthlyConsultationsUsed
        +number whatsappSlaHours
    }

    class ManualPaymentRequest {
        +string requestId
        +string patientId
        +string patientName
        +string email
        +string phone
        +PlanTier planId
        +number durationMonths
        +number amount
        +string currency
        +PaymentMethod paymentMethod
        +string transactionRef
        +string receiptUrl
        +PaymentReviewStatus status
        +string submittedAt
        +string reviewedAt
        +string reviewedBy
        +string rejectionReason
    }

    class PatientSubscriptionRecord {
        +string patientId
        +PlanTier tier
        +string startDate
        +string expiresAt
        +string salesInvoiceId
        +string paymentEntryId
        +string lastUpdated
    }

    ManualPaymentRequest --> PatientSubscriptionRecord : Activates
    PatientSubscriptionRecord --> SubscriptionTelemetry : Evaluates to
```

### 1.1 Types & Enums

```typescript
export type PlanTier = 'starter' | 'vip' | 'intensive' | 'elite' | 'free';

export type SubscriptionStatus =
  | 'active'         // Valid subscription with > 7 days remaining
  | 'expiring_soon'  // Valid subscription with 1-7 days remaining (warning state)
  | 'expired'        // Past expiry date
  | 'pending_review' // Payment proof submitted, awaiting admin approval
  | 'past_due'       // Dunning grace period (3 days)
  | 'trialing'       // 14-day trial
  | 'free';          // No subscription / default account

export type PaymentMethod = 'instapay' | 'vodafone_cash' | 'bank_transfer' | 'stripe';

export type PaymentReviewStatus = 'pending_review' | 'approved' | 'rejected';
```

---

## 2. Zod Validation Schemas

### 2.1 Manual Payment Submission Schema

```typescript
export const SubmitManualPaymentSchema = z.object({
  patientId: z.string().min(1, 'معرف المراجع مطلوب'),
  patientName: z.string().min(1, 'اسم المراجع مطلوب'),
  email: z.string().email('بريد إلكتروني غير صالح'),
  phone: z.string().min(8, 'رقم هاتف غير صالح'),
  planId: z.enum(['starter', 'vip', 'intensive', 'elite']),
  durationMonths: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]).default(1),
  amount: z.number().positive('المبلغ يجب أن يكون أكبر من صفر'),
  currency: z.enum(['EGP', 'SAR', 'AED', 'USD']).default('EGP'),
  paymentMethod: z.enum(['instapay', 'vodafone_cash', 'bank_transfer']),
  transactionRef: z.string().min(3, 'رقم المعاملة / المرجع مطلوب'),
  receiptUrl: z.string().url().optional(),
  notes: z.string().max(500).optional(),
});
```

### 2.2 Admin Activation Schema

```typescript
export const ActivateSubscriptionSchema = z.object({
  requestId: z.string().min(1, 'معرف الطلب مطلوب'),
  patientId: z.string().min(1, 'معرف المريض مطلوب'),
  planTier: z.enum(['starter', 'vip', 'intensive', 'elite']),
  durationMonths: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]),
  amount: z.number().positive(),
  currency: z.enum(['EGP', 'SAR', 'AED', 'USD']),
  paymentMode: z.enum(['InstaPay', 'Vodafone Cash', 'Bank Transfer', 'Cash']),
  referenceNumber: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().max(500).optional(),
});
```

### 2.3 Admin Rejection Schema

```typescript
export const RejectSubscriptionSchema = z.object({
  requestId: z.string().min(1, 'معرف الطلب مطلوب'),
  patientId: z.string().min(1, 'معرف المريض مطلوب'),
  rejectionReason: z.string().min(5, 'يرجى توضيح سبب الرفض بالتفصيل للعميل'),
});
```

---

## 3. Subscription State Machine

```mermaid
stateDiagram-v2
    [*] --> free: Default Patient Registration
    free --> pending_review: Patient Submits InstaPay/Vodafone Proof
    free --> active: Stripe Instant Checkout
    free --> active: Admin Manual Grant

    pending_review --> approved: Admin Clicks "Approve & Activate"
    pending_review --> rejected: Admin Rejects (Invalid Receipt)
    rejected --> pending_review: Patient Resubmits Corrected Proof

    approved --> active: ERPNext Docstatus=1 & Expiry Set

    state active {
        [*] --> healthy: > 7 days remaining
        healthy --> expiring_soon: <= 7 days remaining
    }

    expiring_soon --> active: Renewed / Extended
    expiring_soon --> expired: Expiry Date Reached (0 days)
    
    expired --> active: Re-subscribed / Renewed
    expired --> free: Default Fallback for Permissions
```

---

## 4. Redis Key Structure

| Redis Key | Type | TTL | Purpose |
|---|---|---|---|
| `manual-payment:${requestId}` | String (JSON) | 30 Days | Stores complete manual payment request record |
| `admin:pending-manual-payments` | ZSet | None | Sorted set of pending request IDs scored by timestamp |
| `patient-manual-payments:${patientId}` | Set | None | Index of request IDs submitted by a patient |
| `patient:subscription-telemetry:${patientId}` | String (JSON) | 300s | High-speed cache for evaluated subscription status |

---

## 5. ERPNext Data Mapping (Non-Destructive)

| Application Domain Field | ERPNext DocType & Field | Type | Description |
|---|---|---|---|
| `planTier` | `Patient.custom_subscription_tier` | Select | `'free'`, `'starter'`, `'vip'`, `'intensive'`, `'elite'` |
| `startDate` | `Patient.custom_subscription_start_date` | Date | `YYYY-MM-DD` start date |
| `expiresAt` | `Patient.custom_subscription_expires_at` | Datetime | `YYYY-MM-DD 23:59:59` anchored to Cairo time |
| `amount` / `planTier` | `Sales Invoice Item.item_code` | Link | `SUB-STARTER`, `SUB-VIP`, `SUB-INTENSIVE`, `SUB-ELITE` |
| `costCenter` | `Sales Invoice.cost_center` | Link | `Global Digital Platform - NS` |
| `incomeAccount` | `Sales Invoice Item.income_account` | Link | `4170 - Digital SaaS Subscription Revenue - NS` |
| `paidTo` | `Payment Entry.paid_to` | Link | `1230 - InstaPay` or `1240 - Vodafone Cash` |
