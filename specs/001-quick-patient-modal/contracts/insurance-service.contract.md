# Service Contract: Insurance Payor & Plan System Service

## Service Location: `src/lib/erpnext/insurance.ts` & `src/actions/admin.ts`

---

## Data Contract: System Insurance Payor & Plan
```typescript
export interface SystemInsurancePlan {
  id: string;          // Identifier / ERPNext Plan Name (e.g. 'AXA-Plan-Class-A')
  name: string;        // Display name in Arabic / English (e.g. 'Class A (Gold - ذهبية)')
  payorId: string;     // Parent Insurance Payor ID
  category?: 'VIP' | 'Gold' | 'Silver' | 'Standard' | 'Syndicate';
}

export interface SystemInsurancePayor {
  id: string;          // Identifier / ERPNext Payor Name (e.g. 'أكسا للتأمين (AXA)')
  name: string;        // Official Arabic Name with common acronym
  type: 'Insurance' | 'TPA' | 'Syndicate' | 'Corporate';
  plans: SystemInsurancePlan[];
}
```

---

## Server Action Contract: `getInsurancePayorsAction`
```typescript
export async function getInsurancePayorsAction(): Promise<{
  success: boolean;
  payors: SystemInsurancePayor[];
}>;
```
### Behavior:
1. Queries ERPNext for active `Insurance Payor` and `Insurance Payor Eligibility Plan` records.
2. If ERPNext records exist, merges them with local verified system catalogue.
3. If ERPNext has no payor records, falls back to the verified researched Egyptian insurance matrix and triggers asynchronous sync to ensure ERPNext DocTypes are initialized.
4. Returns list of payors with their associated plans.

---

## ERPNext Persistence Contract: `ensurePatientInsurancePolicy`
```typescript
export async function ensurePatientInsurancePolicy(params: {
  patientId: string;
  patientName: string;
  mobile: string;
  gender?: string;
  country?: string;
  insurancePayor: string;
  insurancePlan?: string;
  policyNumber: string;
  policyExpiry?: string;
}): Promise<{ success: boolean; policyId?: string }>;
```
### Behavior:
1. Validates that `insurancePayor` and `policyNumber` are present.
2. Creates a `Patient Insurance Policy` document in ERPNext linking `patientId` to the payor, plan, and card/policy number.
3. Updates `Patient` custom insurance fields for immediate front-desk display.
