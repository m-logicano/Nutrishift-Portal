import { z } from 'zod';
import {
  NullablePatientPrimaryGoalSchema,
  PatientPrimaryGoalSchema,
} from '@/config/clinical-profile';

// Base API Envelope
export const ERPNextEnvelopeSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    data: dataSchema.optional(),
    message: dataSchema.optional(),
  });

// Customer DocType Schema
export const CustomerDocSchema = z.object({
  name: z.string(),
  customer_name: z.string(),
  email_id: z.string().optional().nullable(),
  mobile_no: z.string().optional().nullable(),
  territory: z.string().optional().nullable(),
  customer_group: z.string().optional().nullable(),
  disabled: z.union([z.number(), z.boolean()]).optional().nullable(),
  creation: z.string().optional(),
});

export type CustomerDoc = z.infer<typeof CustomerDocSchema>;

// Patient DocType Schema
export const PatientDocSchema = z.object({
  name: z.string(), // Patient ID (e.g. PAT-0001 or Patient Name)
  patient_name: z
    .string()
    .nullish()
    .transform((v) => v ?? ''),
  email: z.string().optional().nullable(),
  mobile: z.string().optional().nullable(),
  customer: z.string().optional().nullable(),
  sex: z.string().optional().nullable(),
  dob: z.string().optional().nullable(),
  blood_group: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  status: z
    .string()
    .nullish()
    .transform((v) => v ?? 'Active'),
  primary_healthcare_practitioner: z.string().optional().nullable(),
  custom_subscription_tier: z
    .string()
    .nullish()
    .transform((v) => v ?? 'free'),
  custom_family_role: z.string().optional().nullable(),
  custom_primary_patient: z.string().optional().nullable(),
  creation: z
    .string()
    .nullable()
    .transform((v) => v ?? undefined)
    .optional(),
  modified: z.string().optional().nullable(),
  // Custom Insurance & Clinical Classification
  custom_insurance_company: z.string().optional().nullable(),
  custom_insurance_policy_no: z.string().optional().nullable(),
  custom_insurance_code: z.string().optional().nullable(),
  custom_insurance_plan: z.string().optional().nullable(),
  custom_insurance_expiry: z.string().optional().nullable(),
  custom_job_company: z.string().optional().nullable(),
  custom_referral_source: z.string().optional().nullable(),
  // Lifecycle & Intake Workflow Fields
  workflow_state: z.string().optional().nullable(),
  custom_intake_hash: z.string().optional().nullable(),
  // Native EHR Clinical Fields
  medical_history: z.string().optional().nullable(),
  allergies: z.string().optional().nullable(),
  medication: z.string().optional().nullable(),
  surgical_history: z.string().optional().nullable(),
  tobacco_current_use: z.string().optional().nullable(),
  other_risk_factors: z.string().optional().nullable(),
  marital_status: z.string().optional().nullable(),
  occupation: z.string().optional().nullable(),
  // Curated Clinical Nutrition Custom Fields (Feature 082)
  custom_clinical_condition_tags: z.string().optional().nullable(),
  custom_early_hunger_flag: z.union([z.number(), z.boolean()]).optional().nullable(),
  custom_target_weight_kg: z.number().optional().nullable(),
  custom_primary_goal: NullablePatientPrimaryGoalSchema.optional(),
  custom_eating_behavior_json: z.string().optional().nullable(),
  custom_dietary_preferences_json: z.string().optional().nullable(),
  custom_weight_history_json: z.string().optional().nullable(),
  custom_lifestyle_activity_json: z.string().optional().nullable(),
  custom_family_clinical_history_json: z.string().optional().nullable(),
  custom_extra_clinical_fields_json: z.string().optional().nullable(),
  custom_pinned_food_recall_json: z.string().optional().nullable(),
  custom_pinned_symptoms_json: z.string().optional().nullable(),
  custom_pinned_inbody_json: z.string().optional().nullable(),
});

export type PatientDoc = z.infer<typeof PatientDocSchema>;

// Quick Walk-In Patient Creation Schema
export const CreateWalkInPatientInputSchema = z.object({
  patientName: z.string().min(1, 'اسم المريض مطلوب'),
  phone: z.string().min(8, 'رقم الهاتف مطلوب وغير صحيح'),
  email: z.string().email('بريد إلكتروني غير صالح').optional().or(z.literal('')),
  sex: z.enum(['Male', 'Female', 'Other']).default('Female'),
  primaryGoal: PatientPrimaryGoalSchema.optional().nullable(),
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
  // Family Account Linkage (US6)
  isFamilyMember: z.boolean().default(false),
  primaryCustomerId: z.string().optional().nullable(),
  primaryPatientId: z.string().optional().nullable(),
  familyRole: z.enum(['Primary Account Holder', 'Spouse', 'Child', 'Parent', 'Other']).optional().default('Child'),
});

export type CreateWalkInPatientInput = z.input<typeof CreateWalkInPatientInputSchema>;
export type CreateWalkInPatientOutput = z.output<typeof CreateWalkInPatientInputSchema>;

export const FamilyAccountLookupResultSchema = z.object({
  patientId: z.string(),
  patientName: z.string(),
  customerId: z.string(),
  mobile: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  familyMembersCount: z.number().default(0),
});
export type FamilyAccountLookupResult = z.infer<typeof FamilyAccountLookupResultSchema>;

// Patient Appointment & Encounter Schema
export const AppointmentDocSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional(),
  appointment_date: z.string().optional(),
  appointment_time: z.string().optional(),
  encounter_date: z.string().optional(),
  encounter_time: z.string().optional(),
  practitioner: z.string().optional().nullable(),
  practitioner_name: z.string().optional().nullable(),
  duration: z.number().int().nonnegative().optional().nullable(),
  custom_duration_minutes: z.number().int().nonnegative().optional().nullable(),
  custom_catalog_item_id: z.string().optional().nullable(),
  custom_price_snapshot: z.string().optional().nullable(),
  billing_item: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
  status: z.string().default('Open'),
  custom_clinical_status: z.string().optional().nullable(),
  google_meet_link: z.string().optional().nullable(),
  clinical_notes: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  custom_primary_goal: NullablePatientPrimaryGoalSchema.optional(),
});

export type AppointmentDoc = z.infer<typeof AppointmentDocSchema>;

// Vital Signs & Measurements Schema
export const VitalSignsDocSchema = z.object({
  name: z.string(),
  patient: z.string(),
  appointment: z.string().optional().nullable(),
  signs_date: z.string(),
  signs_time: z.string().optional().nullable(),
  weight: z.number().optional().nullable(),
  height: z.number().optional().nullable(),
  bmi: z.number().optional().nullable(),
  upper_waist: z.union([z.number(), z.string()]).optional().nullable(),
  lower_waist: z.union([z.number(), z.string()]).optional().nullable(),
  mid_waist: z.union([z.number(), z.string()]).optional().nullable(),
  waist_to_height_ratio: z.union([z.number(), z.string()]).optional().nullable(),
  bmi_class: z.string().optional().nullable(),
  body_mass_classification: z.string().optional().nullable(),
  bp_systolic: z.union([z.number(), z.string()]).optional().nullable(),
  bp_diastolic: z.union([z.number(), z.string()]).optional().nullable(),
  pulse: z.union([z.number(), z.string()]).optional().nullable(),
  spo2: z.union([z.number(), z.string()]).optional().nullable(),
  respiratory_rate: z.union([z.number(), z.string()]).optional().nullable(),
  temperature: z.union([z.number(), z.string()]).optional().nullable(),
  rbs: z.union([z.number(), z.string()]).optional().nullable(),
  vital_signs_note: z.string().optional().nullable(),
  nutrition_note: z.string().optional().nullable(),
  owner: z.string().optional().nullable(),
  docstatus: z.number().int().optional().nullable(),
  creation: z.string().optional(),
  modified: z.string().optional().nullable(),
});

export type VitalSignsDoc = z.infer<typeof VitalSignsDocSchema>;

// Clinical File Attachment Schema (0% error with file_category)
export const ClinicalFileSchema = z.object({
  name: z.string(),
  file_name: z.string(),
  file_url: z.string(),
  file_category: z.string().optional().nullable(),
  custom_document_status: z.string().optional().nullable(),
  custom_document_source: z.string().optional().nullable(),
  custom_uploaded_by: z.string().optional().nullable(),
  custom_upload_notes: z.string().optional().nullable(),
  file_size: z.number().optional().nullable(),
  owner: z.string().optional().nullable(),
  attached_to_doctype: z.string().optional().nullable(),
  attached_to_name: z.string().optional().nullable(),
  is_private: z.number().optional().nullable(),
  creation: z.string().optional(),
});

export type ClinicalFile = z.infer<typeof ClinicalFileSchema>;

// Sales Invoice Item Schema
export const SalesInvoiceItemSchema = z.object({
  name: z.string().optional(),
  item_code: z.string().optional(),
  item_name: z.string().optional(),
  qty: z.number().optional(),
  rate: z.number().optional(),
  amount: z.number().optional(),
});

export type SalesInvoiceItem = z.infer<typeof SalesInvoiceItemSchema>;

// Sales Invoice Schema (Billing & Subscriptions)
export const SalesInvoiceDocSchema = z.object({
  name: z.string(),
  customer: z.string(),
  posting_date: z.string(),
  due_date: z.string().optional().nullable(),
  grand_total: z.number(),
  outstanding_amount: z.number().optional().nullable(),
  status: z.string(),
  currency: z.string().default('USD'),
  items: z.array(SalesInvoiceItemSchema).optional().default([]),
});

export type SalesInvoiceDoc = z.infer<typeof SalesInvoiceDocSchema>;

// Diet Plan Protocol Schema
export const DietPlanItemSchema = z.object({
  food_name: z.string(),
  quantity: z.number().default(1),
  unit: z.string().default('serving'),
  notes: z.string().optional().nullable(),
});

export const DietPlanMealSchema = z.object({
  meal_time: z.string(),
  items: z.array(DietPlanItemSchema).default([]),
});

export const DietPlanDocSchema = z.object({
  name: z.string(),
  patient: z.string(),
  title: z.string().default('Personalized Clinical Nutrition Plan'),
  from_date: z.string().optional(),
  to_date: z.string().optional(),
  calories_target: z.number().optional().nullable(),
  meals: z.array(DietPlanMealSchema).default([]),
});

export type DietPlanDoc = z.infer<typeof DietPlanDocSchema>;

// ERPNext Digital Product Raw Schema (Item doctype with item_group = 'Products')
export const StoreProductItemSchema = z.object({
  name: z.string(),
  item_code: z.string(),
  item_name: z.string(),
  item_group: z.string(),
  marketing_title_ar: z.string().optional().nullable(),
  marketing_subtitle_ar: z.string().optional().nullable(),
  highlights_ar: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  cover_image_url: z.string().optional().nullable(),
  digital_file_url: z.string().optional().nullable(),
  digital_files: z.string().optional().nullable(),
  item_slug: z.string().optional().nullable(),
  standard_rate: z.number().optional().nullable(),
  standard_rate_egp: z.number().optional().nullable(),
  standard_rate_sar: z.number().optional().nullable(),
  standard_rate_usd: z.number().optional().nullable(),
  is_published_on_web: z.number().optional().default(1),
  disabled: z.number().optional().default(0),
});

export type StoreProductItem = z.infer<typeof StoreProductItemSchema>;

// Public Safe Store Product (Strictly excludes digital download links to prevent unauthorized leaks)
export const PublicStoreProductSchema = z.object({
  id: z.string(),
  itemCode: z.string(),
  itemSlug: z.string().optional().nullable(),
  title: z.string(),
  sub: z.string(),
  type: z.string().default('دليل رقمي'),
  bestseller: z.boolean().default(false),
  coverImageUrl: z.string().optional().nullable(),
  highlights: z.array(z.string()).default([]),
  prices: z.record(
    z.string(),
    z.object({
      current: z.string(),
      original: z.string(),
      save: z.string(),
    })
  ),
  officialUrl: z.string(),
  waText: z.string(),
});

export type PublicStoreProduct = z.infer<typeof PublicStoreProductSchema>;

// Purchased Digital Product (Displayed in "كتبي وأدلتي المقتناة")
export const PurchasedDigitalProductSchema = z.object({
  id: z.string(),
  itemCode: z.string(),
  itemSlug: z.string().optional().nullable(),
  title: z.string(),
  sub: z.string().optional().nullable(),
  coverImageUrl: z.string().optional().nullable(),
  purchaseDate: z.string().optional().nullable(),
  accessType: z.enum(['purchased', 'subscription_included', 'admin_grant']).default('purchased'),
  allowDownload: z.boolean().default(true),
  format: z.string().default('html_interactive'),
});

export type PurchasedDigitalProduct = z.infer<typeof PurchasedDigitalProductSchema>;

// ==========================================
// Care Packages & Pricing Matrix (SSOT)
// ==========================================

export const SupportedCurrencySchema = z.enum(['EGP', 'SAR', 'AED', 'USD']);
export type SupportedCurrency = z.infer<typeof SupportedCurrencySchema>;

export const PackageDurationSchema = z.union([
  z.literal(1),
  z.literal(3),
  z.literal(6),
  z.literal(12),
]);
export type PackageDuration = z.infer<typeof PackageDurationSchema>;

export const PackageKeySchema = z.enum(['basic', 'comprehensive', 'intensive', 'vip']);
export type PackageKey = z.infer<typeof PackageKeySchema>;

export const DurationPricingRateSchema = z.object({
  EGP: z.number().positive(),
  SAR: z.number().positive(),
  AED: z.number().positive(),
  USD: z.number().positive(),
  badge_ar: z.string().optional(),
  badge_en: z.string().optional(),
});
export type DurationPricingRate = z.infer<typeof DurationPricingRateSchema>;

export const ERPNextItemPageContentPricingSchema = z.object({
  key: PackageKeySchema,
  badge_ar: z.string().optional(),
  badge_en: z.string().optional(),
  popular: z.boolean().default(false),
  original_monthly_rate_usd: z.number().positive(),
  pricing_matrix: z.record(
    z.string(), // '1', '3', '6', '12'
    DurationPricingRateSchema
  ),
  clinical_features_ar: z.array(z.string()).default([]),
  clinical_features_en: z.array(z.string()).default([]),
});
export type ERPNextItemPageContentPricing = z.infer<typeof ERPNextItemPageContentPricingSchema>;

export const DurationPriceBreakdownSchema = z.object({
  totalFormatted: z.string(),
  totalRaw: z.number().positive(),
  monthlyFormatted: z.string(),
  monthlyRaw: z.number().positive(),
  originalFormatted: z.string().optional(),
  originalRaw: z.number().optional(),
  discountPercent: z.number().nonnegative().optional(),
  badge: z.string().optional(),
});
export type DurationPriceBreakdown = z.infer<typeof DurationPriceBreakdownSchema>;

export const PortalCarePackageSchema = z.object({
  id: z.string(),
  itemCode: z.string(),
  key: PackageKeySchema,
  title: z.string(),
  subtitle: z.string(),
  badge: z.string(),
  popular: z.boolean().default(false),
  features: z.array(z.string()),
  durations: z.record(
    z.string(), // '1', '3', '6', '12'
    z.record(SupportedCurrencySchema, DurationPriceBreakdownSchema)
  ),
  waText: z.record(
    z.string(),
    z.record(SupportedCurrencySchema, z.string())
  ).optional(),
});
export type PortalCarePackage = z.infer<typeof PortalCarePackageSchema>;


