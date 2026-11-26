# Data Model: Customer Registration & Patient Onboarding Decoupling

**Feature**: `068-customer-patient-onboarding-decoupling`  
**Date**: 2026-11-15  
**Spec Reference**: `specs/068-customer-patient-onboarding-decoupling/spec.md`

---

## Entities & Schemas

### 1. User Kind & Roles State Machine

```
   [Visitor / Guest]
          │
          │ (Signs up with Credentials or Google)
          ▼
   [Customer] ────────────────────────────────────────┐
   - kind: 'customer'                                  │ (Browses free guides,
   - role: 'customer'                                  │  Ghost books, products)
   - customer_id: 'CUST-XXXXX'                         │
   - patient_id: '' (NO PAT- ID)                       │
          │                                            │
          │ (Submits "Apply as Patient" Intake Form)    │
          ▼                                            │
   [Patient (Free Tier)] <─────────────────────────────┘
   - kind: 'patient'
   - role: 'free'
   - tier: 'free'
   - customer_id: 'CUST-XXXXX'
   - patient_id: 'PAT-YYYY-XXXXX' (Official Medical File)
   - custom_subscription_tier: 'free'
   - status: 'Active'
          │
          │ (Subscribes to Paid Care Plan)
          ▼
   [Patient (Paid Tier)]
   - kind: 'patient'
   - tier: 'starter' | 'vip' | 'intensive' | 'elite'
   - custom_subscription_tier: [Tier]
```

---

### 2. Patient Intake Application Schema

```typescript
export const ApplyAsPatientInputSchema = z.object({
  customerId: z.string().min(1, 'Customer ID is required'),
  patientName: z.string().trim().min(2, 'Name must be at least 2 characters'),
  sex: z.enum(['Male', 'Female', 'Other']),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid Date of Birth required (YYYY-MM-DD)'),
  mobile: z.string().trim().min(8, 'Valid mobile number required'),
  country: z.string().trim().default('Egypt'),
  governorate: z.string().trim().optional(),
  city: z.string().trim().optional(),
  medicalHistory: z.string().trim().max(1000).optional(),
  allergies: z.string().trim().max(500).optional(),
  healthGoals: z.string().trim().max(500).optional(),
});

export type ApplyAsPatientInput = z.infer<typeof ApplyAsPatientInputSchema>;
```

---

### 3. ERPNext Patient Doc Representation

```typescript
export interface ERPNextPatientPayload {
  first_name: string;
  patient_name: string;
  customer: string; // Links to Customer.name
  sex: 'Male' | 'Female' | 'Other';
  dob?: string;
  mobile?: string;
  email: string;
  country: string;
  status: 'Active';
  custom_subscription_tier: 'free';
  custom_family_role: 'Primary Account Holder';
}
```

---

### 4. Portal Subscriptions vs Invoices Presentation View Model

```typescript
export type FinancialCardSubTab = 'subscriptions' | 'receipts';

export interface PatientSubscriptionOverview {
  tier: 'free' | 'starter' | 'vip' | 'intensive' | 'elite';
  planName: string;
  isFreeTier: boolean;
  status: 'Active' | 'Expired' | 'Pending';
  doctorName?: string | null;
  enrolledDate?: string | null;
  expiryDate?: string | null;
  canUpgrade: boolean;
}

export interface InvoiceRecord {
  id: string;
  date: string;
  planName: string;
  amount: string;
  status: string;
}
```
