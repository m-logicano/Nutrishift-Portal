/**
 * Contract: Patient Identity Resolution & Family Tree Management
 * Feature: 049-patient-assessment-system
 */

import { z } from 'zod';
import {
  FamilyRoleSchema,
  IdentityResolutionStatusSchema,
  ConflictReasonSchema,
} from '../data-model';

export const ResolvePatientIdentityInputSchema = z.object({
  code: z.string().optional(),
  phone: z.string().optional(),
  fullName: z.string().optional(),
  age: z.number().int().optional(),
  gender: z.enum(['Male', 'Female']).optional(),
  email: z.string().email().optional(),
});

export type ResolvePatientIdentityInput = z.infer<typeof ResolvePatientIdentityInputSchema>;

export const CandidatePatientSummarySchema = z.object({
  patientId: z.string(),
  patientName: z.string(),
  mobile: z.string(),
  customer: z.string().optional(),
  familyRole: FamilyRoleSchema.optional(),
  primaryPatientId: z.string().optional(),
  age: z.number().optional(),
  gender: z.string().optional(),
});

export type CandidatePatientSummary = z.infer<typeof CandidatePatientSummarySchema>;

export const ResolvePatientIdentityResultSchema = z.object({
  status: IdentityResolutionStatusSchema,
  resolvedPatient: CandidatePatientSummarySchema.nullable(),
  customer: z.string().nullable().optional(),
  conflictReason: ConflictReasonSchema.optional(),
  conflictCandidates: z.array(CandidatePatientSummarySchema).default([]),
  warnings: z.array(z.string()).default([]),
});

export type ResolvePatientIdentityResult = z.infer<typeof ResolvePatientIdentityResultSchema>;

export interface PatientIdentityGateway {
  /**
   * Find patient by explicit code (e.g. PAT-00100)
   */
  findByCode(code: string): Promise<CandidatePatientSummary | null>;

  /**
   * Search all patients sharing a mobile number (normalized)
   */
  findByNormalizedPhone(phoneDigits: string): Promise<CandidatePatientSummary[]>;

  /**
   * List all patients belonging to a shared billing Customer
   */
  findFamilyMembersByCustomer(customerName: string): Promise<CandidatePatientSummary[]>;

  /**
   * Create a new family member Patient linked to an existing Customer
   */
  createFamilyMemberPatient(input: {
    customerName: string;
    patientName: string;
    mobile: string;
    familyRole: z.infer<typeof FamilyRoleSchema>;
    primaryPatientId?: string;
    sex?: 'Male' | 'Female';
    dob?: string;
  }): Promise<{ patientId: string }>;
}
