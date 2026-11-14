import { z } from 'zod';
import { FamilyRoleSchema } from '../data-model';

/**
 * Contract: Admin Reception Family Member Walk-In Creation
 * Enforces strict typing for the family account toggle in QuickPatientCreateDialog.
 */

export const FamilySearchQuerySchema = z.object({
  query: z.string().min(2, 'Search query must be at least 2 characters'),
});

export type FamilySearchQuery = z.infer<typeof FamilySearchQuerySchema>;

export const PrimaryFamilyAccountSummarySchema = z.object({
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  customerId: z.string().min(1),
  mobile: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  governorate: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
});

export type PrimaryFamilyAccountSummary = z.infer<typeof PrimaryFamilyAccountSummarySchema>;

export const CreateFamilyWalkInPatientInputSchema = z.object({
  patientName: z.string().min(1, 'Patient name is required'),
  phone: z.string().min(8, 'Valid phone number is required'),
  sex: z.enum(['Male', 'Female', 'Other']).default('Female'),
  age: z.number().int().min(0).max(130).optional().nullable(),
  dob: z.string().optional().nullable(),
  phoneCountry: z.string().optional().default('eg'),
  country: z.string().optional().default('Egypt'),
  countryCode: z.string().optional().default('EG'),
  governorate: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  
  // Family account linkage
  isFamilyMember: z.boolean(),
  primaryCustomerId: z.string().min(1, 'Primary customer ID is required when linking family member').optional(),
  primaryPatientId: z.string().min(1, 'Primary patient ID is required when linking family member').optional(),
  familyRole: FamilyRoleSchema.optional().default('Child'),
});

export type CreateFamilyWalkInPatientInput = z.infer<typeof CreateFamilyWalkInPatientInputSchema>;

export const CreateFamilyWalkInPatientResponseSchema = z.object({
  success: z.boolean(),
  patientId: z.string().optional(),
  patientName: z.string().optional(),
  customerId: z.string().optional(),
  familyRole: z.string().optional(),
  primaryPatientId: z.string().optional(),
  error: z.string().optional(),
});

export type CreateFamilyWalkInPatientResponse = z.infer<typeof CreateFamilyWalkInPatientResponseSchema>;
