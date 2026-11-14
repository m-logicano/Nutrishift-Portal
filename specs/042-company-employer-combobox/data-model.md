# Data Model: Multi-Locale Companies, Branches & Settings Management (Feature 042)

**Branch**: `042-company-employer-combobox`  
**Date**: 2026-11-08  
**Status**: Ready for Implementation  

---

## 1. Domain Entities & Value Objects

### 1.1 `CountryCode` & `CompanySector`

```typescript
export type CountryCode = 'EG' | 'SA' | 'AE' | 'KW' | 'QA' | 'GLOBAL';

export type CompanySector =
  | 'telecom_tech'              // الاتصالات وتكنولوجيا المعلومات
  | 'banking_finance'           // البنوك والخدمات المالية
  | 'petroleum_energy'          // البترول والغاز والطاقة
  | 'construction_real_estate'  // المقاولات والتطوير العقاري
  | 'pharma_healthcare'         // الأدوية والرعاية الصحية
  | 'fmcg_retail'               // الأغذية والمشروبات والتجزئة
  | 'government_syndicate'      // القطاع الحكومي والنقابات
  | 'aviation_transport'        // الطيران والنقل واللوجستيات
  | 'other';                    // قطاعات أخرى
```

### 1.2 `CompanyBranch`

```typescript
export interface CompanyBranch {
  id: string;              // e.g., 'vodafone_eg_smart_village'
  nameAr: string;          // e.g., 'القرية الذكية'
  nameEn?: string;         // e.g., 'Smart Village'
  city?: string;           // e.g., 'Giza'
  country?: CountryCode;   // e.g., 'EG'
}
```

### 1.3 `CompanyDefinition`

```typescript
export interface CompanyDefinition {
  id: string;              // Unique immutable slug, e.g., 'aramco_sa', 'vodafone_eg'
  nameAr: string;          // Primary Arabic name
  nameEn?: string;         // Primary English name
  displayName: string;     // Unified display label (Arabic or bilingual)
  country: CountryCode;    // Target operating country or 'GLOBAL'
  sector: CompanySector;   // Industry classification
  isMultinational?: boolean; // True if multinational enterprise
  parentCompanyId?: string; // Reference to parent group if subsidiary
  branches?: CompanyBranch[]; // Associated offices / branches
  aliases?: string[];      // Search keywords and common ticker/abbreviations
  isCustom?: boolean;      // True if created by clinic operator
  createdAt?: string;      // ISO timestamp
  updatedAt?: string;      // ISO timestamp
  isActive?: boolean;      // For soft deactivation in Settings CRUD
}
```

### 1.4 Form & Component State

```typescript
export interface JobCompanyComboboxProps {
  value?: string;
  onChange: (value: string) => void;
  countryCode?: CountryCode | string;
  onQuickCreate?: (newCompany: CompanyDefinition) => void;
  id?: string;
  name?: string;
  placeholder?: string;
  label?: React.ReactNode;
  disabled?: boolean;
  error?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  inputClassName?: string;
}
```

---

## 2. Storage & Persistence Schema

### 2.1 Browser Storage Schema (`window.localStorage`)
Key: `nutrishift:custom_employers:v2`
Structure:
```json
[
  {
    "id": "custom-1731082500000",
    "nameAr": "مستشفى الموسى التخصصي",
    "nameEn": "Al-Moosa Specialist Hospital",
    "displayName": "مستشفى الموسى التخصصي",
    "country": "SA",
    "sector": "pharma_healthcare",
    "isCustom": true,
    "branches": [
      { "id": "br-1", "nameAr": "فرع الأحساء", "city": "Al-Ahsa" }
    ],
    "isActive": true,
    "createdAt": "2026-11-08T19:30:00.000Z"
  }
]
```

### 2.2 ERPNext Patient DocType Integration
Stores the combined company and branch string into `Patient.custom_job_company`:
- Single entity: `"فودافون مصر"`
- Entity with branch: `"فودافون مصر - القرية الذكية"`
- Backward-compatible, searchable, and displays in standard ERPNext patient lists and exports.

---

## 3. Zod Validation Schemas

```typescript
import { z } from 'zod';

export const CompanyBranchSchema = z.object({
  id: z.string().min(1),
  nameAr: z.string().min(2).max(100),
  nameEn: z.string().max(100).optional(),
  city: z.string().max(100).optional(),
  country: z.enum(['EG', 'SA', 'AE', 'KW', 'QA', 'GLOBAL']).optional(),
});

export const CompanyDefinitionSchema = z.object({
  id: z.string().min(1).max(100),
  nameAr: z.string().min(2).max(140),
  nameEn: z.string().max(140).optional(),
  displayName: z.string().min(2).max(140),
  country: z.enum(['EG', 'SA', 'AE', 'KW', 'QA', 'GLOBAL']),
  sector: z.enum([
    'telecom_tech',
    'banking_finance',
    'petroleum_energy',
    'construction_real_estate',
    'pharma_healthcare',
    'fmcg_retail',
    'government_syndicate',
    'aviation_transport',
    'other',
  ]),
  isMultinational: z.boolean().optional(),
  parentCompanyId: z.string().optional(),
  branches: z.array(CompanyBranchSchema).optional(),
  aliases: z.array(z.string()).optional(),
  isCustom: z.boolean().optional(),
  isActive: z.boolean().optional().default(true),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
```

---

## 4. State Transitions

```
[Intake Form / Settings View]
       │
       ├─► [Focus Combobox] ──► Reads active patient country (e.g. SA or EG)
       │         │
       │         └─► Loads Country Catalog (SA / EG) + Multinational + Custom
       │
       ├─► [Search Query Typed]
       │         │
       │         ├─► [Normalized Filter] ──► Displays matching companies with country flag
       │         │
       │         ├─► [Item Selected] ──► Shows optional branches (if any)
       │         │         │
       │         │         └─► Branch Picked ──► Formats "Company - Branch"
       │         │
       │         └─► [No Match / Custom] ──► Shows "+ إضافة [query] كجهة عمل جديدة"
       │                   │
       │                   └─► Quick-Add ──► Appends to custom list & selects
       │
       └─► [Settings CRUD (/admin/settings/companies)]
                 │
                 ├─► List with Country / Sector Tabs
                 ├─► Create Company Modal (with Branches)
                 ├─► Edit Company & Branches Modal
                 └─► Deactivate / Delete Action
```