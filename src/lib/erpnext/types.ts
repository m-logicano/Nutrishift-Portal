import { z } from 'zod';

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
  customer_group: z.string().optional().nullable(),
  creation: z.string().optional(),
});

export type CustomerDoc = z.infer<typeof CustomerDocSchema>;

// Patient DocType Schema
export const PatientDocSchema = z.object({
  name: z.string(), // Patient ID (e.g. PAT-0001 or Patient Name)
  patient_name: z.string().default(''),
  email: z.string().optional().nullable(),
  mobile: z.string().optional().nullable(),
  customer: z.string().optional().nullable(),
  sex: z.string().optional().nullable(),
  dob: z.string().optional().nullable(),
  blood_group: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  status: z.string().default('Active'),
  primary_healthcare_practitioner: z.string().optional().nullable(),
  custom_subscription_tier: z.enum(['free', 'paid', 'admin']).default('free'),
  creation: z.string().optional(),
});

export type PatientDoc = z.infer<typeof PatientDocSchema>;

// Patient Appointment & Encounter Schema
export const AppointmentDocSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional(),
  appointment_date: z.string().optional(),
  appointment_time: z.string().optional(),
  encounter_date: z.string().optional(),
  encounter_time: z.string().optional(),
  practitioner_name: z.string().optional().nullable(),
  status: z.string().default('Open'),
  google_meet_link: z.string().optional().nullable(),
  clinical_notes: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export type AppointmentDoc = z.infer<typeof AppointmentDocSchema>;

// Vital Signs & Measurements Schema
export const VitalSignsDocSchema = z.object({
  name: z.string(),
  patient: z.string(),
  signs_date: z.string(),
  signs_time: z.string().optional().nullable(),
  weight: z.number().optional().nullable(),
  height: z.number().optional().nullable(),
  bmi: z.number().optional().nullable(),
  upper_waist: z.union([z.number(), z.string()]).optional().nullable(),
  lower_waist: z.union([z.number(), z.string()]).optional().nullable(),
  waist_to_height_ratio: z.union([z.number(), z.string()]).optional().nullable(),
  bmi_class: z.string().optional().nullable(),
  body_mass_classification: z.string().optional().nullable(),
  bp_systolic: z.number().optional().nullable(),
  bp_diastolic: z.number().optional().nullable(),
  vital_signs_note: z.string().optional().nullable(),
  nutrition_note: z.string().optional().nullable(),
  creation: z.string().optional(),
});

export type VitalSignsDoc = z.infer<typeof VitalSignsDocSchema>;

// Clinical File Attachment Schema (0% error with file_category)
export const ClinicalFileSchema = z.object({
  name: z.string(),
  file_name: z.string(),
  file_url: z.string(),
  file_category: z.string().optional().nullable(),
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
