# Data Model & Schema Definitions: Multi-Branch Clinic Settings

**Feature Identifier**: `075-multi-branch-clinic-settings`  
**Domain**: Administration / Settings  
**Date**: 2026-11-15  

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    ORGANIZATION_PROFILE ||--|{ CLINIC_BRANCH : owns
    CLINIC_BRANCH ||--|{ EXAMINATION_ROOM : contains
    CLINIC_BRANCH ||--o| ERPNEXT_COST_CENTER : maps_to
    EXAMINATION_ROOM ||--o| ERPNEXT_HEALTHCARE_SERVICE_UNIT : maps_to

    ORGANIZATION_PROFILE {
        string nameAr
        string nameEn
        string legalName
        string taxId
        string commercialRegister
        string phone
        string whatsapp
        string email
        string baseCurrency
        string logoUrl
        string faviconUrl
    }

    CLINIC_BRANCH {
        string id PK
        string code
        string nameAr
        string nameEn
        boolean isPrimary
        boolean isActive
        string phone
        string addressStreet
        string city
        string state
        string googleMapsUrl
        int[] workingDays
        string workingHoursStart
        string workingHoursEnd
        string costCenter
        EXAMINATION_ROOM[] examinationRooms
    }

    EXAMINATION_ROOM {
        string id PK
        string nameAr
        string nameEn
        string serviceUnitDocName
        string roomType
        boolean isActive
    }
```

---

## 2. TypeScript & Zod Schemas

Location: `src/modules/admin/clinic-settings.ts`

```typescript
import { z } from 'zod';

export const ExaminationRoomSchema = z.object({
  id: z.string(), // e.g. "room_mdi_01"
  nameAr: z.string().min(1, 'اسم الغرفة بالعربية مطلوب'),
  nameEn: z.string().optional(),
  serviceUnitDocName: z.string().optional(), // ERPNext Healthcare Service Unit Name (e.g. "Clinic Room 1 - Maadi")
  roomType: z.enum(['consultation', 'inbody', 'procedure', 'triage']).default('consultation'),
  isActive: z.boolean().default(true),
});

export type ExaminationRoom = z.infer<typeof ExaminationRoomSchema>;

export const ClinicBranchSchema = z.object({
  id: z.string(), // e.g. "br_maadi"
  code: z.string().min(2).max(10).toUpperCase(), // e.g. "MDI"
  nameAr: z.string().min(2, 'اسم الفرع بالعربية مطلوب'),
  nameEn: z.string().min(2, 'English branch name required'),
  isPrimary: z.boolean().default(false),
  isActive: z.boolean().default(true),
  phone: z.string().default(''),
  addressStreet: z.string().default(''),
  city: z.string().default('القاهرة'),
  state: z.string().default('القاهرة'),
  googleMapsUrl: z.string().url().optional().or(z.literal('')),
  
  // Operating Doors Schedule for this physical location
  workingDays: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4]), // Sun-Thu
  workingHoursStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:mm format required').default('09:00'),
  workingHoursEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:mm format required').default('21:00'),
  
  // Accounting & Clinical Mapping
  costCenter: z.string().optional(), // ERPNext Cost Center (e.g. "Physical Clinic Operations - Maadi - NS")
  examinationRooms: z.array(ExaminationRoomSchema).default([]),
});

export type ClinicBranch = z.infer<typeof ClinicBranchSchema>;
```

---

## 3. Integration with `ClinicDefaultsSchema`

```typescript
export const ClinicDefaultsSchema = z.object({
  // Organization Legal & Identity Data
  clinicProfile: ClinicProfileSchema.default(() => ClinicProfileSchema.parse({})),
  
  // Multi-Branch Registry
  branches: z.array(ClinicBranchSchema).default([
    {
      id: 'br_main_maadi',
      code: 'MDI',
      nameAr: 'عيادات نوتري شيفت - المقر الرئيسي (المعادي)',
      nameEn: 'NutriShift Specialized Clinics - HQ (Maadi)',
      isPrimary: true,
      isActive: true,
      phone: '+20 100 000 0000',
      addressStreet: 'شارع النصر، المعادي الجديدة',
      city: 'القاهرة',
      state: 'القاهرة',
      googleMapsUrl: '',
      workingDays: [0, 1, 2, 3, 4],
      workingHoursStart: '09:00',
      workingHoursEnd: '21:00',
      costCenter: 'Physical Clinic Operations - Main - NS',
      examinationRooms: [
        {
          id: 'room_01',
          nameAr: 'عيادة الكشف 1 (التغذية الإكلينيكية)',
          nameEn: 'Consultation Suite 1',
          roomType: 'consultation',
          isActive: true,
        },
        {
          id: 'room_inbody',
          nameAr: 'غرفة قياسات InBody والقياسات الحيوية',
          nameEn: 'InBody Body Composition Suite',
          roomType: 'inbody',
          isActive: true,
        },
      ],
    },
  ]),

  // Non-breaking fallback for legacy consumers
  defaultClinicBranch: z.string().default('عيادات نوتري شيفت - المقر الرئيسي (المعادي)'),

  // ... (Other centralized settings: bookingPolicies, currencySettings, catalogConfig, etc.)
});
```
