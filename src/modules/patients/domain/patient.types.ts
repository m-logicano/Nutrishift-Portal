import { z } from 'zod';

export const FamilyRoleSchema = z.enum([
  'Primary Account Holder',
  'Spouse',
  'Child',
  'Parent',
  'Other',
]);

export type FamilyRole = z.infer<typeof FamilyRoleSchema>;

export const AssignedDigitalProductSchema = z.object({
  name: z.string().optional(),
  itemCode: z.string(),
  itemName: z.string().optional(),
  assignedDate: z.string(),
  validUntil: z.string().nullable().optional(),
  allowDownload: z.boolean().default(false),
  assignedBy: z.string().optional(),
});

export type AssignedDigitalProduct = z.infer<typeof AssignedDigitalProductSchema>;

export const CustomerProfileSchema = z.object({
  customerId: z.string(),
  customerName: z.string(),
  email: z.string().email(),
  phone: z.string(),
  leadId: z.string().optional(),
  ghostMemberId: z.string().optional(),
  subscriptionTier: z.string().default('free'),
  assignedProducts: z.array(AssignedDigitalProductSchema).default([]),
});

export type CustomerProfile = z.infer<typeof CustomerProfileSchema>;

export const PatientProfileSchema = z.object({
  patientId: z.string(),
  patientName: z.string(),
  customerId: z.string(),
  familyRole: FamilyRoleSchema.default('Primary Account Holder'),
  primaryPatientId: z.string().optional(),
  sex: z.enum(['Male', 'Female', 'Other']),
  dob: z.string().optional(),
  mobile: z.string(),
  email: z.string().email(),
  country: z.string().default('Egypt'),
  status: z.enum(['Active', 'Disabled']).default('Active'),
  workflowState: z.string().optional(),
  customIntakeHash: z.string().optional(),
  medicalHistory: z.string().optional(),
  allergies: z.string().optional(),
  occupation: z.string().optional(),
});

export type PatientProfile = z.infer<typeof PatientProfileSchema>;

export const UpdatePatientMedicalDataSchema = z.object({
  patientId: z.string().min(1),
  medicalHistory: z.string().optional(),
  allergies: z.string().optional(),
  occupation: z.string().optional(),
});

export type UpdatePatientMedicalDataInput = z.infer<typeof UpdatePatientMedicalDataSchema>;

export const UserKindSchema = z.enum(['customer', 'patient', 'staff']);
export type UserKind = z.infer<typeof UserKindSchema>;

export const CustomerSessionSchema = z.object({
  userId: z.string(),
  email: z.string().email(),
  name: z.string(),
  kind: z.literal('customer'),
  role: z.string().default('customer'),
  customerId: z.string(),
  patientId: z.string().optional().nullable(),
  ghostMemberId: z.string().optional(),
  tier: z.string().default('free'),
});

export type CustomerSession = z.infer<typeof CustomerSessionSchema>;

export const IdentityResolutionStatusSchema = z.enum([
  'RESOLVED_EXACT_CODE',
  'RESOLVED_PHONE_AND_NAME',
  'RESOLVED_FAMILY_MEMBER',
  'CONFLICT_UNREGISTERED',
  'CONFLICT_AMBIGUOUS',
  'CONFLICT_TAMPERED',
  'CONFLICT_CANCELLED',
]);

export type IdentityResolutionStatus = z.infer<typeof IdentityResolutionStatusSchema>;

export const ConflictReasonSchema = z.enum([
  'UNREGISTERED_PATIENT',
  'NAME_MISMATCH',
  'AMBIGUOUS_FAMILY_MEMBER',
  'CODE_APPOINTMENT_MISMATCH',
  'APPOINTMENT_CANCELLED',
  'APPOINTMENT_NOT_FOUND',
]);

export type ConflictReason = z.infer<typeof ConflictReasonSchema>;
