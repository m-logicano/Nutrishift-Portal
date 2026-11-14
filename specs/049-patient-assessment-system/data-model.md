# Data Model: Patient Assessment System

**Feature**: `049-patient-assessment-system`  
**Date**: 2026-11-11  
**Status**: Completed (Phase 1)

---

## 1. Domain Entities & Schemas

### 1.1 Patient Assessment Entity (`Patient Assessment` DocType)

```typescript
import { z } from 'zod';

export const AssessmentStatusSchema = z.enum([
  'Submitted',  // Ingested successfully, linked to patient, awaiting review
  'In_Review',  // Dietitian has opened and is evaluating
  'Approved',   // Dietitian finalized assessment and created meal plan
  'Archived',   // Historical record superseded by newer check-in
  'Conflict',   // Identity or registration conflict requiring staff resolution
]);

export type AssessmentStatus = z.infer<typeof AssessmentStatusSchema>;

export const AssessmentTypeSchema = z.enum([
  'intake',
  'weekly_checkin',
  'monthly_reassessment',
]);

export type AssessmentType = z.infer<typeof AssessmentTypeSchema>;

export const ExternalPlatformSchema = z.enum([
  'fillout',
  'tally',
  'internal',
]);

export type ExternalPlatform = z.infer<typeof ExternalPlatformSchema>;

// Layer 2: Quantitative Vitals & Clinical Indicators
export const AssessmentVitalsSchema = z.object({
  weightKg: z.number().min(20).max(350).nullable().optional(),
  heightCm: z.number().min(50).max(250).nullable().optional(),
  bmi: z.number().min(10).max(100).nullable().optional(),
  age: z.number().int().min(1).max(120).nullable().optional(),
  gender: z.enum(['Male', 'Female']).nullable().optional(),
  hasChronicDiseases: z.boolean().default(false),
  chronicDiseasesNotes: z.string().optional(),
  hasMedications: z.boolean().default(false),
  medicationsNotes: z.string().optional(),
  hasAllergies: z.boolean().default(false),
  allergiesNotes: z.string().optional(),
  isPregnantOrLactating: z.boolean().default(false),
});

export type AssessmentVitals = z.infer<typeof AssessmentVitalsSchema>;

// Layer 3: 6 Modular Section Schemas

/**
 * Step 1: Personal History (Pruned)
 * Retains ONLY essential identity bridge fields.
 * Redundant fields (Email, Job, Marital Status, Work Nature) are pruned
 * to prevent double entry and data conflicts with Tier 1 Customer Registration.
 */
export const PersonalHistorySectionSchema = z.object({
  code: z.string().optional(),       // cak1eFkvnM6bHomhVbxaUF (Primary Key bridge)
  phone: z.string().optional(),      // uLGaRgaWL9N6MuwWLSoddE (Fallback identifier)
  fullName: z.string().optional(),   // epUeujBqgnAPFFc3mQGyJk (Verification name)
  age: z.number().optional(),        // qg1B5gzqfYsoYd3uQFMup1 (Clinical bio-marker)
  gender: z.string().optional(),     // q_gender (Clinical bio-marker)
  submissionDate: z.string().optional(),
});

export const FamilyHistorySectionSchema = z.object({
  familyHasChronicDiseases: z.string().optional(),
  diseaseNature: z.string().optional(),
  familyWeightTrend: z.string().optional(),
  familyWeightKg: z.number().optional(),
});

export const MedicalHistorySectionSchema = z.object({
  takingMedications: z.string().optional(),
  medicationsList: z.string().optional(),
  takingHerbs: z.string().optional(),
  herbsList: z.string().optional(),
  hasAllergies: z.string().optional(),
  allergiesList: z.string().optional(),
  hadSurgeries: z.string().optional(),
  surgeryType: z.string().optional(),
  isSmoking: z.string().optional(),
  cigarettesPerDay: z.number().optional(),
  chronicDiseasesChecklist: z.array(z.string()).optional(),
  lactationStatus: z.string().optional(),
  deliveryType: z.string().optional(),
  pregnanciesCount: z.number().optional(),
  sleepIssues: z.string().optional(),
  stressOrDepression: z.string().optional(),
  emotionalEating: z.string().optional(),
  menstrualDisorders: z.string().optional(),
});

export const FoodPreferencesSectionSchema = z.object({
  dislikedFoods: z.array(z.string()).optional(),
  canEatWithoutCarbs: z.string().optional(),
});

export const DietaryHabitsSectionSchema = z.object({
  sodaFrequency: z.string().optional(),
  fastFoodFrequency: z.string().optional(),
  sweetsFrequency: z.string().optional(),
  teaCoffeeCupsPerDay: z.number().optional(),
  mealsPerDay: z.number().optional(),
  waterLitersPerDay: z.number().optional(),
  frequentHunger: z.string().optional(),
  flavorPreference: z.string().optional(),
});

export const ObesityActivitySectionSchema = z.object({
  currentHeightCm: z.number().optional(),
  currentWeightKg: z.number().optional(),
  highestWeightKg: z.number().optional(),
  lowestWeightKg: z.number().optional(),
  lastYearWeightKg: z.number().optional(),
  childhoodWeight: z.string().optional(),
  previousDietExperience: z.string().optional(),
  previousDietMethod: z.string().optional(),
  previousWeightLostKg: z.number().optional(),
  previousDietMeds: z.string().optional(),
  physicalActivityLevel: z.string().optional(),
  exerciseTimesPerWeek: z.number().optional(),
  exerciseType: z.string().optional(),
});

// Complete Patient Assessment DocType Boundary Schema
export const PatientAssessmentDocSchema = z.object({
  name: z.string(), // e.g. ASM-.YYYY.-.#####.
  patient: z.string().nullable().optional(), // Link to Patient
  patient_name: z.string().default(''),
  mobile_no: z.string().default(''),
  assessment_name: z.string().default('1 - Primary Assessment Survey'),
  assessment_type: AssessmentTypeSchema.default('intake'),
  assessment_date: z.string(), // YYYY-MM-DD
  external_platform: ExternalPlatformSchema.default('fillout'),
  external_submission_id: z.string(), // Idempotency key
  status: AssessmentStatusSchema.default('Submitted'),

  // Layer 2
  weight_kg: z.number().nullable().optional(),
  height_cm: z.number().nullable().optional(),
  bmi: z.number().nullable().optional(),
  age: z.number().nullable().optional(),
  gender: z.enum(['Male', 'Female']).nullable().optional(),
  has_chronic_diseases: z.number().default(0), // ERPNext Check is 0 or 1
  chronic_diseases_notes: z.string().nullable().optional(),
  has_medications: z.number().default(0),
  medications_notes: z.string().nullable().optional(),
  has_allergies: z.number().default(0),
  allergies_notes: z.string().nullable().optional(),
  is_pregnant_or_lactating: z.number().default(0),

  // Layer 3 (6 JSON sections stored as strings in ERPNext Long Text / Code)
  personal_history_json: z.string().default('{}'),
  family_history_json: z.string().default('{}'),
  medical_history_json: z.string().default('{}'),
  food_preferences_json: z.string().default('{}'),
  dietary_habits_json: z.string().default('{}'),
  obesity_activity_json: z.string().default('{}'),

  // Layer 4
  raw_payload_json: z.string().default('{}'),

  // Review & Conflict Tracking
  reviewed_by: z.string().nullable().optional(),
  review_timestamp: z.string().nullable().optional(),
  clinical_dietitian_notes: z.string().nullable().optional(),
  identity_resolution_status: z.string().optional(),
  identity_conflict_details: z.string().optional(),
});

export type PatientAssessmentDoc = z.infer<typeof PatientAssessmentDocSchema>;
```

---

## 2. Tier 1 Customer Registration Schema (Google Sheets: `Nutrishift-Customers`)

Spreadsheet ID: `13rsBLWU_1ZMMPcZaj8oPRc-y0LAvmo4JGnjpT3MiVr8`  
Sheet: `Nutrishift-Customers`

| Column | Field Name | Type | Description |
|---|---|---|---|
| A | `CustomerCode` | String | Master Unique Code (`PAT-XXXXX` / `CUST-XXXXX`) |
| B | `CustomerName` | String | Verified full customer name |
| C | `Phone` | String | Normalized phone number with country code |
| D | `Email` | String | Verified email address |
| E | `Gender` | String | `Male` / `Female` |
| F | `CountryCode` | String | `EG`, `SA`, `AE`, etc. |
| G | `City` | String | Cairo, Alexandria, Riyadh, etc. |
| H | `LeadStatus` | String | `New`, `Contacted`, `Registered`, `Active_Client`, `Lost` |
| I | `RegisteredAt` | DateTime | ISO timestamp of customer registration |
| J | `LeadSource` | String | Zite form ID, campaign tag, or referrer |
| K | `Notes` | String | Administrative notes or package selection |

---

## 3. ERPNext Custom DocType JSON Fixture (`Patient Assessment.json`)

```json
{
  "doctype": "DocType",
  "name": "Patient Assessment",
  "module": "Healthcare",
  "custom": 1,
  "is_submittable": 0,
  "track_changes": 1,
  "autoname": "format:ASM-.YYYY.-.#####",
  "naming_rule": "Expression",
  "fields": [
    {
      "fieldname": "section_metadata",
      "fieldtype": "Section Break",
      "label": "Assessment Metadata"
    },
    {
      "fieldname": "patient",
      "fieldtype": "Link",
      "options": "Patient",
      "label": "Patient",
      "in_standard_filter": 1,
      "in_list_view": 1
    },
    {
      "fieldname": "patient_name",
      "fieldtype": "Data",
      "label": "Patient Name",
      "in_list_view": 1,
      "read_only": 1
    },
    {
      "fieldname": "mobile_no",
      "fieldtype": "Data",
      "label": "Mobile Number",
      "in_standard_filter": 1
    },
    {
      "fieldname": "col_meta_1",
      "fieldtype": "Column Break"
    },
    {
      "fieldname": "assessment_name",
      "fieldtype": "Data",
      "label": "Assessment Name",
      "default": "1 - Primary Assessment Survey"
    },
    {
      "fieldname": "assessment_type",
      "fieldtype": "Select",
      "options": "intake\nweekly_checkin\nmonthly_reassessment",
      "label": "Assessment Type",
      "default": "intake"
    },
    {
      "fieldname": "assessment_date",
      "fieldtype": "Date",
      "label": "Assessment Date",
      "reqd": 1,
      "in_list_view": 1
    },
    {
      "fieldname": "status",
      "fieldtype": "Select",
      "options": "Submitted\nIn_Review\nApproved\nArchived\nConflict",
      "label": "Status",
      "default": "Submitted",
      "in_standard_filter": 1,
      "in_list_view": 1
    },
    {
      "fieldname": "external_submission_id",
      "fieldtype": "Data",
      "label": "External Submission ID",
      "unique": 1,
      "read_only": 1
    },
    {
      "fieldname": "external_platform",
      "fieldtype": "Select",
      "options": "fillout\ntally\ninternal",
      "label": "External Platform",
      "default": "fillout"
    },
    {
      "fieldname": "section_vitals",
      "fieldtype": "Section Break",
      "label": "Clinical Vitals & Indicators"
    },
    {
      "fieldname": "weight_kg",
      "fieldtype": "Float",
      "label": "Weight (kg)",
      "precision": 1
    },
    {
      "fieldname": "height_cm",
      "fieldtype": "Float",
      "label": "Height (cm)",
      "precision": 1
    },
    {
      "fieldname": "bmi",
      "fieldtype": "Float",
      "label": "BMI",
      "precision": 1,
      "read_only": 1
    },
    {
      "fieldname": "col_vitals_1",
      "fieldtype": "Column Break"
    },
    {
      "fieldname": "age",
      "fieldtype": "Int",
      "label": "Age"
    },
    {
      "fieldname": "gender",
      "fieldtype": "Select",
      "options": "Male\nFemale",
      "label": "Gender"
    },
    {
      "fieldname": "has_chronic_diseases",
      "fieldtype": "Check",
      "label": "Has Chronic Diseases"
    },
    {
      "fieldname": "has_medications",
      "fieldtype": "Check",
      "label": "Takes Medications"
    },
    {
      "fieldname": "has_allergies",
      "fieldtype": "Check",
      "label": "Has Allergies"
    },
    {
      "fieldname": "is_pregnant_or_lactating",
      "fieldtype": "Check",
      "label": "Pregnant / Lactating"
    },
    {
      "fieldname": "section_clinical_history",
      "fieldtype": "Section Break",
      "label": "Clinical Section Details (Modular JSON)"
    },
    {
      "fieldname": "personal_history_json",
      "fieldtype": "Code",
      "options": "JSON",
      "label": "Personal History JSON"
    },
    {
      "fieldname": "family_history_json",
      "fieldtype": "Code",
      "options": "JSON",
      "label": "Family History JSON"
    },
    {
      "fieldname": "medical_history_json",
      "fieldtype": "Code",
      "options": "JSON",
      "label": "Medical History JSON"
    },
    {
      "fieldname": "food_preferences_json",
      "fieldtype": "Code",
      "options": "JSON",
      "label": "Food Preferences JSON"
    },
    {
      "fieldname": "dietary_habits_json",
      "fieldtype": "Code",
      "options": "JSON",
      "label": "Dietary Habits JSON"
    },
    {
      "fieldname": "obesity_activity_json",
      "fieldtype": "Code",
      "options": "JSON",
      "label": "Obesity & Activity JSON"
    },
    {
      "fieldname": "section_raw_audit",
      "fieldtype": "Section Break",
      "label": "Raw Audit & Ingestion Telemetry"
    },
    {
      "fieldname": "identity_resolution_status",
      "fieldtype": "Data",
      "label": "Identity Resolution Status",
      "read_only": 1
    },
    {
      "fieldname": "identity_conflict_details",
      "fieldtype": "Code",
      "options": "JSON",
      "label": "Identity Conflict Details"
    },
    {
      "fieldname": "raw_payload_json",
      "fieldtype": "Long Text",
      "label": "Raw Webhook Payload",
      "read_only": 1
    },
    {
      "fieldname": "section_review",
      "fieldtype": "Section Break",
      "label": "Practitioner Audit"
    },
    {
      "fieldname": "reviewed_by",
      "fieldtype": "Link",
      "options": "Healthcare Practitioner",
      "label": "Reviewed By"
    },
    {
      "fieldname": "review_timestamp",
      "fieldtype": "Datetime",
      "label": "Review Timestamp"
    },
    {
      "fieldname": "clinical_dietitian_notes",
      "fieldtype": "Small Text",
      "label": "Dietitian Audit Notes"
    }
  ],
  "permissions": [
    {
      "role": "System Manager",
      "read": 1,
      "write": 1,
      "create": 1,
      "delete": 1
    },
    {
      "role": "Physician",
      "read": 1,
      "write": 1,
      "create": 1
    },
    {
      "role": "Nursing User",
      "read": 1,
      "write": 1
    }
  ]
}
```

---

## 4. Custom Field Additions to Standard `Patient` DocType

```json
[
  {
    "doctype": "Custom Field",
    "dt": "Patient",
    "fieldname": "custom_family_role",
    "label": "Family Role",
    "fieldtype": "Select",
    "options": "\nPrimary Account Holder\nSpouse\nChild\nParent\nOther",
    "insert_after": "customer"
  },
  {
    "doctype": "Custom Field",
    "dt": "Patient",
    "fieldname": "custom_primary_patient",
    "label": "Primary Family Patient",
    "fieldtype": "Link",
    "options": "Patient",
    "insert_after": "custom_family_role"
  }
]
```

---

## 5. Admin Reception Walk-In Patient & Family Account Registration Schema

```typescript
export const FamilyRoleSchema = z.enum([
  'Primary Account Holder',
  'Spouse',
  'Child',
  'Parent',
  'Other',
]);

export type FamilyRole = z.infer<typeof FamilyRoleSchema>;

// Augmented Walk-In Registration Schema with Family Toggle
export const CreateWalkInPatientInputSchema = z.object({
  patientName: z.string().min(1, 'اسم المريض مطلوب'),
  phone: z.string().min(8, 'رقم الهاتف مطلوب وغير صحيح'),
  email: z.string().email('بريد إلكتروني غير صالح').optional().or(z.literal('')),
  sex: z.enum(['Male', 'Female', 'Other']).default('Female'),
  age: z.number().int().min(0).max(130).optional().nullable(),
  dob: z.string().optional().nullable(),
  phoneCountry: z.string().optional().default('eg'),
  country: z.string().optional().default('Egypt'),
  countryCode: z.string().optional().default('EG'),
  governorate: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  
  // Insurance Details
  insuranceCompany: z.string().optional().nullable(),
  insurancePolicyNo: z.string().optional().nullable(),
  insuranceCode: z.string().optional().nullable(),
  insurancePlan: z.string().optional().nullable(),
  insuranceExpiry: z.string().optional().nullable(),
  jobCompany: z.string().optional().nullable(),
  referralSource: z.string().optional().nullable(),

  // Family Account Toggle & Linkage (FR-012)
  isFamilyMember: z.boolean().default(false),
  primaryCustomerId: z.string().optional().nullable(),
  primaryPatientId: z.string().optional().nullable(),
  familyRole: FamilyRoleSchema.optional().default('Child'),
});

export type CreateWalkInPatientInput = z.infer<typeof CreateWalkInPatientInputSchema>;

export const FamilyAccountLookupResultSchema = z.object({
  patientId: z.string(),
  patientName: z.string(),
  customerId: z.string(),
  mobile: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  familyRole: z.string().optional().nullable(),
  existingMembersCount: z.number().default(0),
});

export type FamilyAccountLookupResult = z.infer<typeof FamilyAccountLookupResultSchema>;
```

