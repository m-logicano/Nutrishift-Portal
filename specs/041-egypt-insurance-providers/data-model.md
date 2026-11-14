# Data Model: Comprehensive Egyptian Medical Insurance Companies and TPAs Expansion

**Feature**: `041-egypt-insurance-providers`  
**Date**: 2026-11-08  
**Status**: Completed

---

## 1. Domain Entities & Schemas

### `InsurancePlanDefinition`
Represents an individual benefit tier or network level within an insurance payor.

```typescript
export interface InsurancePlanDefinition {
  /** Unique uppercase slug identifier (e.g., 'GLOBE-TIER1', 'UNI-A-PLUS') */
  id: string;
  /** Bilingual descriptive name of the tier (e.g., 'Class A+ (VIP / Elite - تغطية شاملة)') */
  name: string;
  /** Standard classification category for visual badging and copay mapping */
  category?: 'VIP' | 'Gold' | 'Silver' | 'Standard' | 'Syndicate';
}
```

### `InsurancePayorDefinition`
Represents a medical insurance company, third-party claim administrator (TPA), government health scheme, syndicate, or direct corporate entity operating in Egypt.

```typescript
export interface InsurancePayorDefinition {
  /** Unique uppercase slug identifier (e.g., 'GLOBEMED', 'UNICARE', 'MEDRIGHT') */
  id: string;
  /** Full bilingual name formatted as 'Arabic Name (English Name)' */
  name: string;
  /** Broad operational classification */
  type: 'Insurance' | 'TPA' | 'Syndicate' | 'Corporate' | 'Government';
  /** Available plan tiers and networks associated with this payor */
  plans: InsurancePlanDefinition[];
  /** Official hotline / customer call center for authorizations and inquiries */
  hotline?: string;
  /** Industry standard TPA/Insur registration code */
  code?: string;
  /** Operational notes (e.g. required approvals or special instructions) */
  notes?: string;
}
```

---

## 2. Validation Rules & Invariants

1. **Uniqueness**:
   - Every `InsurancePayorDefinition.id` MUST be unique across `SYSTEM_INSURANCE_PAYORS`.
   - Every `InsurancePlanDefinition.id` MUST be unique globally or scoped under the payor.
2. **Naming Convention**:
   - Payor names MUST adhere to the pattern: `[Arabic Name] ([English Name])`.
   - Examples:
     - `جلوب ميد مصر (GlobeMed Egypt)`
     - `يوني كير مصر (Unicare Egypt)`
     - `ميدرايت لإدارة الخدمات الطبية (MedRight for Medical Claims)`
3. **Immutability of Existing IDs**:
   - Existing payor IDs (`AXA`, `BUPA`, `METLIFE`, `MISR_INS`, `GIG`, `MEDNET`, `NEXTCARE`, `PRIME_HEALTH`, `ALLIANZ`, `SYNDICATE_DOCTORS`, `SYNDICATE_ENGINEERS`, `CORPORATE_DIRECT`) MUST remain identical to preserve compatibility with existing database records and tests.
4. **Resilient Querying**:
   - `getPlansForPayor(payorName)` MUST trim surrounding whitespace and perform case-insensitive comparison against `payor.name`.
   - If `payorName` is null, undefined, empty, or not found, it must return `[]` (an empty array).

---

## 3. Relationship to ERPNext & Patient Profiles

```mermaid
erDiagram
    PATIENT_PROFILE ||--o| INSURANCE_PAYOR : "holds policy with"
    INSURANCE_PAYOR ||--|{ INSURANCE_PLAN : "offers"
    PATIENT_APPOINTMENT ||--o| FINANCIAL_SNAPSHOT : "contains"
    FINANCIAL_SNAPSHOT }|--|| INSURANCE_PAYOR : "references"

    INSURANCE_PAYOR {
        string id PK
        string name "Arabic (English)"
        string type "TPA | Insurance | Syndicate | Government"
        string hotline "Customer support & approvals"
        string code "e.g. TPA-GLOBEMED"
    }

    INSURANCE_PLAN {
        string id PK
        string name "Tier Name"
        string category "VIP | Gold | Silver | Standard"
    }

    FINANCIAL_SNAPSHOT {
        string paymentMode "Insurance"
        string insuranceCompany "Payor name"
        string insurancePolicyNo "Policy / Card ID"
        string insurancePlan "Tier ID or Name"
        number copayAmount "Patient portion"
        string paymentStatus "Paid | Insurance"
    }
```

---

## 4. Entity Catalog (Additions)

| Payor ID | Arabic & English Name | Type | Hotline | Code | Plans Count |
|---|---|---|---|---|---|
| `GLOBEMED` | جلوب ميد مصر (GlobeMed Egypt) | TPA | 19575 | TPA-GLOBEMED | 5 |
| `UNICARE` | يوني كير مصر (Unicare Egypt) | TPA | 19389 | TPA-UNICARE | 5 |
| `MEDRIGHT` | ميدرايت لإدارة الخدمات الطبية (MedRight for Medical Claims) | TPA | 19897 | TPA-MEDRIGHT | 5 |
| `CAREPLUS` | كير بلس مصر (Care Plus Egypt) | TPA | 17144 | TPA-CAREPLUS | 4 |
| `INAYA` | عناية مصر للرعاية الطبية (Inaya Egypt) | TPA | 19659 | TPA-INAYA | 3 |
| `MEDMARK` | ميدمارك للرعاية الطبية (Medmark TPA) | TPA | 19274 | TPA-MEDMARK | 3 |
| `MOHANDES` | المهندس للتأمين (Mohandes Insurance) | Insurance | 19163 | INS-MOHANDES | 3 |
| `DELTA_INS` | الدلتا للتأمين (Delta Insurance) | Insurance | 19747 | INS-DELTA | 3 |
| `ROYAL_INS` | رويال للتأمين (Royal Insurance Egypt) | Insurance | 16424 | INS-ROYAL | 3 |
| `SUEZ_CANAL_INS` | قناة السويس للتأمين (Suez Canal Insurance) | Insurance | 16292 | INS-SCI | 3 |
| `WATANIA_INS` | الشركة الوطنية للتأمين (Watania Insurance) | Insurance | 16565 | INS-WATANIA | 3 |
| `UHIA` | الهيئة العامة للتأمين الصحي الشامل (UHIA) | Government | 15344 | GOV-UHIA | 2 |
| `SYNDICATE_PHARMACISTS` | نقابة الصيادلة (Pharmacists Syndicate) | Syndicate | - | SYN-PHARM | 2 |
| `SYNDICATE_COMMERCIAL` | نقابة التجاريين (Commercial Professions Syndicate) | Syndicate | - | SYN-COMM | 1 |
| `SYNDICATE_LAWYERS` | نقابة المحامين (Lawyers Syndicate) | Syndicate | - | SYN-LAW | 1 |
