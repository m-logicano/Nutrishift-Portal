# Data Model: Quick Patient Registration & Intake System

**Branch**: `001-quick-patient-modal`  
**Date**: 2026-11-01  

---

## 1. UI Component State Model (`QuickPatientCreateDialog`)

### 1.1 Core Identity State (Always Required)
| Field | Type | Validation Rules | Description |
|---|---|---|---|
| `patientName` | `string` | Min 2 characters, required | Patient full legal name |
| `phoneCountry` | `string` | Valid ISO2 (e.g. `'eg'`, `'sa'`), required | Country code for phone dial code and flag |
| `phone` | `string` | Validated by country mask or ITU-T E.164 | National or international phone digits |
| `sex` | `'Female' \| 'Male' \| 'Other'` | Required, default `'Female'` | Patient gender |
| `age` | `number \| ''` | Optional, integer 0 - 120 | Approximate age in years |
| `dob` | `string` | Optional, format `YYYY-MM-DD` | Date of birth (bidirectionally synced with age) |

### 1.2 Cascading Location State (Accordion 1, Optional)
| Field | Type | Default | Description |
|---|---|---|---|
| `countryCode` | `string` | `'EG'` (or GeoIP detected) | ISO2 country code (synced with phoneCountry) |
| `countryName` | `string` | `'مصر'` (localized) | Full country name in Arabic / English |
| `stateCode` | `string` | `''` | State / Governorate ISO or code from `country-state-city` |
| `governorate` | `string` | `''` | Localized governorate name (e.g. 'القاهرة', 'الجيزة') |
| `city` | `string` | `''` | Localized city name (e.g. 'مدينة نصر', 'الدقي') |
| `address` | `string` | `''` | Detailed street address |
| `email` | `string` | `''` | Contact email |
| `autoEmail` | `boolean` | `true` | When true, generates `{cleanPhone}@portal.nutri-shift.com` |

### 1.3 Insurance & Corporate Classification State (Accordion 2, Optional)
| Field | Type | Default | Description |
|---|---|---|---|
| `insuranceCompany` | `string` | `''` | Selected Insurance Payor Name / ID (e.g. 'أكسا للتأمين (AXA)') |
| `insurancePlan` | `string` | `''` | Selected Plan / Class (e.g. 'Class A (Gold)') |
| `insurancePolicyNo`| `string` | `''` | Policy / membership card ID |
| `insuranceCode` | `string` | `''` | Optional corporate / group account code |
| `insuranceExpiry` | `string` | `''` | Policy expiration date (`YYYY-MM-DD`) |
| `jobCompany` | `string` | `''` | Employer / corporate sponsor |
| `referralSource` | `string` | `'زيارة مباشرة (Walk-in)'` | Patient acquisition source |

---

## 2. Server Action Payloads & Schemas

### 2.1 `CreateWalkInPatientInput` Schema (`src/lib/erpnext/types.ts`)
```typescript
export const CreateWalkInPatientInputSchema = z.object({
  patientName: z.string().min(2, 'اسم المريض يجب أن يتكون من حرفين على الأقل'),
  phone: z.string().min(8, 'رقم الهاتف غير صالح'),
  phoneCountry: z.string().optional().default('eg'),
  email: z.string().email('البريد الإلكتروني غير صالح').optional().or(z.literal('')),
  sex: z.enum(['Male', 'Female', 'Other']).default('Female'),
  age: z.number().int().min(0).max(130).optional().nullable(),
  dob: z.string().optional().nullable(),
  
  // Location details
  country: z.string().optional().default('Egypt'),
  countryCode: z.string().optional().default('EG'),
  governorate: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  address: z.string().optional().nullable(),

  // Insurance details
  insuranceCompany: z.string().optional().nullable(),
  insurancePlan: z.string().optional().nullable(),
  insurancePolicyNo: z.string().optional().nullable(),
  insuranceCode: z.string().optional().nullable(),
  insuranceExpiry: z.string().optional().nullable(),
  jobCompany: z.string().optional().nullable(),
  referralSource: z.string().optional().nullable(),
});

export type CreateWalkInPatientInput = z.infer<typeof CreateWalkInPatientInputSchema>;
```

### 2.2 Success Result (`SelectedPatient`)
```typescript
export interface CreateWalkInPatientResult {
  success: boolean;
  patientId?: string;
  patientName?: string;
  email?: string;
  phone?: string;
  error?: string;
}
```

---

## 3. ERPNext Healthcare DocType Mappings

### 3.1 DocType: `Patient`
```json
{
  "doctype": "Patient",
  "first_name": "سارة محمد أحمد",
  "patient_name": "سارة محمد أحمد",
  "customer": "سارة محمد أحمد",
  "mobile": "+201012345678",
  "email": "201012345678@portal.nutri-shift.com",
  "sex": "Female",
  "dob": "1996-05-14",
  "status": "Active",
  "country": "Egypt",
  "custom_insurance_company": "أكسا للتأمين (AXA)",
  "custom_insurance_plan": "Class A (Gold)",
  "custom_insurance_policy_no": "AXA-883921",
  "custom_insurance_expiry": "2027-12-31",
  "custom_job_company": "Vodafone Egypt",
  "custom_referral_source": "زيارة مباشرة (Walk-in)"
}
```

### 3.2 DocType: `Address` (Dynamic Link to Patient & Customer)
```json
{
  "doctype": "Address",
  "address_title": "سارة محمد أحمد - الرئيسي",
  "address_type": "Personal",
  "address_line1": "شارع مصطفى النحاس، عمارة 14",
  "city": "مدينة نصر",
  "state": "القاهرة",
  "country": "Egypt",
  "phone": "+201012345678",
  "is_primary_address": 1,
  "links": [
    {
      "link_doctype": "Patient",
      "link_name": "HLC-PAT-2026-00042"
    },
    {
      "link_doctype": "Customer",
      "link_name": "سارة محمد أحمد"
    }
  ]
}
```

### 3.3 DocType: `Patient Insurance Policy` (Conditional on Insurance Provided)
```json
{
  "doctype": "Patient Insurance Policy",
  "patient": "HLC-PAT-2026-00042",
  "patient_name": "سارة محمد أحمد",
  "gender": "Female",
  "mobile_number": "+201012345678",
  "insurance_payor": "أكسا للتأمين (AXA)",
  "insurance_plan": "Class A (Gold)",
  "policy_number": "AXA-883921",
  "policy_expiry_date": "2027-12-31"
}
```

### 3.4 DocType: `Insurance Payor` & `Insurance Payor Eligibility Plan`
- `Insurance Payor`:
  ```json
  {
    "doctype": "Insurance Payor",
    "insurance_payor_name": "أكسا للتأمين (AXA)",
    "disabled": 0
  }
  ```
- `Insurance Payor Eligibility Plan`:
  ```json
  {
    "doctype": "Insurance Payor Eligibility Plan",
    "insurance_plan_name": "Class A (Gold)",
    "insurance_payor": "أكسا للتأمين (AXA)",
    "is_active": 1
  }
  ```
