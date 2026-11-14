# Data Model: Online Care Management & Telehealth Decoupling

**Feature**: `046-online-care-management`  
**Date**: 2026-11-10  

---

## 1. Entities & Data Structures

### A. Appointment Modality Extension (`Patient Appointment`)
Extends the standard ERPNext `Patient Appointment` schema via non-destructive custom fields:

```typescript
export type AppointmentModality = 'In-Clinic' | 'Telehealth';

export interface TelehealthAppointmentMeta {
  custom_modality: AppointmentModality;
  custom_meeting_link?: string;       // Google Meet or Zoom URL
  custom_meeting_provider?: 'google_meet' | 'zoom' | 'other';
  custom_telehealth_status?: 'Scheduled' | 'Waiting_Room' | 'In_Call' | 'Completed' | 'Missed';
}
```

### B. New DocType: `Patient Assessment`
Represents an intake or periodic follow-up survey submitted by a patient (e.g. from Fillout).

```typescript
export interface PatientAssessmentDoc {
  name: string;                         // ASM-.YYYY.-.#####.
  patient: string;                      // Link to Patient (PAT-XXXXX)
  patient_name: string;
  mobile_no: string;
  assessment_name: string;              // "1 - Primary Assessment Survey"
  assessment_type: 'intake' | 'weekly_checkin' | 'monthly_reassessment';
  assessment_date: string;              // YYYY-MM-DD
  external_platform: 'fillout' | 'tally' | 'internal';
  external_submission_id: string;       // Unique submission ID (idempotency key)
  
  // Extracted quantitative metrics
  weight_kg?: number;
  height_cm?: number;
  bmi?: number;
  age?: number;
  gender?: 'Male' | 'Female';
  
  // Clinical flags
  has_chronic_diseases: boolean;
  chronic_diseases_notes?: string;
  has_medications: boolean;
  medications_notes?: string;
  has_allergies: boolean;
  allergies_notes?: string;
  
  // Verbatim full survey response
  form_response_json: string;           // Serialized JSON of all steps & widgets
  
  // Clinical Review Lifecycle
  status: 'Submitted' | 'In_Review' | 'Approved' | 'Archived';
  reviewed_by?: string;                 // Healthcare Practitioner
  review_timestamp?: string;            // YYYY-MM-DD HH:mm:ss
  clinical_dietitian_notes?: string;
}
```

### C. Atomic Catalog Services (Remote Care)

```typescript
export interface RemoteCareServiceDefinition {
  id: string;
  item_code: string;
  item_name_ar: string;
  item_name_en: string;
  service_type: 'online_nutrition_program' | 'auxiliary';
  duration_minutes: number;
  requires_practitioner: boolean;
  is_billable: boolean;
}

export const REMOTE_CARE_SERVICES: RemoteCareServiceDefinition[] = [
  {
    id: 'SRV-TELE-CONSULT',
    item_code: 'SRV-TELE-CONSULT',
    item_name_ar: 'استشارة أونلاين بالفيديو (30 دقيقة)',
    item_name_en: '1-on-1 Telehealth Video Consultation (30 min)',
    service_type: 'online_nutrition_program',
    duration_minutes: 30,
    requires_practitioner: true,
    is_billable: true,
  },
  {
    id: 'SRV-DIET-PLAN-CUSTOM',
    item_code: 'SRV-DIET-PLAN-CUSTOM',
    item_name_ar: 'تصميم وتحديث الخطة الغذائية العلاجية',
    item_name_en: 'Custom Medical Diet Plan Design & Update',
    service_type: 'auxiliary',
    duration_minutes: 0,
    requires_practitioner: true,
    is_billable: false,
  },
  {
    id: 'SRV-ASSESSMENT-AUDIT',
    item_code: 'SRV-ASSESSMENT-AUDIT',
    item_name_ar: 'مراجعة وتدقيق استبيان المتابعة والقياسات',
    item_name_en: 'Assessment & Biometric Audit Review',
    service_type: 'auxiliary',
    duration_minutes: 0,
    requires_practitioner: true,
    is_billable: false,
  },
  {
    id: 'SRV-WHATSAPP-SUPPORT',
    item_code: 'SRV-WHATSAPP-SUPPORT',
    item_name_ar: 'خدمة الدعم الطبي والمتابعة اليومية عبر واتساب',
    item_name_en: 'Continuous WhatsApp Medical Care Support',
    service_type: 'auxiliary',
    duration_minutes: 0,
    requires_practitioner: false,
    is_billable: false,
  },
  {
    id: 'SRV-SMART-GROCERY',
    item_code: 'SRV-SMART-GROCERY',
    item_name_ar: 'قوائم مشتريات ذكية وكتيبات التغذية',
    item_name_en: 'Smart Grocery Lists & Digital Nutrition Guides',
    service_type: 'auxiliary',
    duration_minutes: 0,
    requires_practitioner: false,
    is_billable: false,
  },
];
```

### D. Composite Healthcare Packages (`CompositePackage`)

```typescript
export interface NutrishiftCompositePackage {
  id: string;
  package_name: string;
  package_name_ar: string;
  tier_code: 'basic' | 'comprehensive' | 'intensive' | 'vip';
  validity_days: number;
  monthly_rate_egp: number;
  monthly_rate_usd: number;
  monthly_quotas: Record<string, number>;
}

export const OFFICIAL_ONLINE_PACKAGES: NutrishiftCompositePackage[] = [
  {
    id: 'PKG-ONLINE-BASIC-1M',
    package_name: 'Online Basic Package (1 Month)',
    package_name_ar: 'باقة الأساس أونلاين (شهر)',
    tier_code: 'basic',
    validity_days: 30,
    monthly_rate_egp: 598,
    monthly_rate_usd: 33,
    monthly_quotas: {
      'SRV-TELE-CONSULT': 0,
      'SRV-DIET-PLAN-CUSTOM': 1,
      'SRV-ASSESSMENT-AUDIT': 1,
      'SRV-WHATSAPP-SUPPORT': 1,
    },
  },
  {
    id: 'PKG-ONLINE-COMP-1M',
    package_name: 'Online Comprehensive Package (1 Month)',
    package_name_ar: 'باقة الرعاية الشاملة أونلاين (شهر)',
    tier_code: 'comprehensive',
    validity_days: 30,
    monthly_rate_egp: 1132,
    monthly_rate_usd: 66,
    monthly_quotas: {
      'SRV-TELE-CONSULT': 1,
      'SRV-DIET-PLAN-CUSTOM': 2,
      'SRV-ASSESSMENT-AUDIT': 2,
      'SRV-WHATSAPP-SUPPORT': 1,
    },
  },
  {
    id: 'PKG-ONLINE-INT-1M',
    package_name: 'Online Intensive Package (1 Month)',
    package_name_ar: 'باقة المتابعة المكثفة أونلاين (شهر)',
    tier_code: 'intensive',
    validity_days: 30,
    monthly_rate_egp: 1798,
    monthly_rate_usd: 100,
    monthly_quotas: {
      'SRV-TELE-CONSULT': 2,
      'SRV-DIET-PLAN-CUSTOM': 4,
      'SRV-ASSESSMENT-AUDIT': 4,
      'SRV-WHATSAPP-SUPPORT': 1,
      'SRV-SMART-GROCERY': 1,
    },
  },
  {
    id: 'PKG-ONLINE-VIP-1M',
    package_name: 'Online VIP Elite Package (1 Month)',
    package_name_ar: 'باقة النخبة VIP أونلاين (شهر)',
    tier_code: 'vip',
    validity_days: 30,
    monthly_rate_egp: 4132,
    monthly_rate_usd: 266,
    monthly_quotas: {
      'SRV-TELE-CONSULT': 8,
      'SRV-DIET-PLAN-CUSTOM': 30,
      'SRV-ASSESSMENT-AUDIT': 30,
      'SRV-WHATSAPP-SUPPORT': 1,
      'SRV-SMART-GROCERY': 1,
    },
  },
];
```
