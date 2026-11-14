/**
 * Contract: Assessment Webhook Ingestion & Clinical Review Actions
 * Feature: 049-patient-assessment-system
 */

import { z } from 'zod';
import {
  AssessmentStatusSchema,
  AssessmentVitalsSchema,
  PersonalHistorySectionSchema,
  FamilyHistorySectionSchema,
  MedicalHistorySectionSchema,
  FoodPreferencesSectionSchema,
  DietaryHabitsSectionSchema,
  ObesityActivitySectionSchema,
} from '../data-model';

// Generic Incoming Webhook Payload (Fillout/Tally normalized envelope)
export const IngestionWebhookPayloadSchema = z.object({
  submissionId: z.string().min(1),
  formId: z.string().min(1),
  formName: z.string().optional(),
  submittedAt: z.string(), // ISO-8601
  urlParameters: z
    .record(z.string(), z.string().optional())
    .optional()
    .default({}),
  questions: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      type: z.string(),
      value: z.unknown(),
    })
  ),
  rawPayload: z.record(z.string(), z.unknown()).optional(),
});

export type IngestionWebhookPayload = z.infer<typeof IngestionWebhookPayloadSchema>;

export const AssessmentIngestionResponseSchema = z.object({
  success: z.boolean(),
  assessmentId: z.string().optional(),
  status: AssessmentStatusSchema,
  patientId: z.string().nullable().optional(),
  vitalsRecorded: z.boolean().default(false),
  conflictReason: z.string().optional(),
  message: z.string().optional(),
});

export type AssessmentIngestionResponse = z.infer<typeof AssessmentIngestionResponseSchema>;

// Staff Conflict Resolution Input
export const ResolveAssessmentConflictInputSchema = z.object({
  assessmentId: z.string().min(1),
  resolutionAction: z.enum([
    'link_existing_patient',
    'create_family_member',
    'create_new_patient',
    'correct_phone_and_retry',
  ]),
  selectedPatientId: z.string().optional(),
  targetCustomerName: z.string().optional(),
  familyRole: z.enum(['spouse', 'child', 'parent', 'other']).optional(),
  correctedPhone: z.string().optional(),
  staffNotes: z.string().optional(),
});

export type ResolveAssessmentConflictInput = z.infer<typeof ResolveAssessmentConflictInputSchema>;

export interface AssessmentGateway {
  createAssessment(data: {
    submissionId: string;
    formId: string;
    formName: string;
    submissionDate: string;
    patientId?: string | null;
    patientName?: string;
    mobileNo?: string;
    status: z.infer<typeof AssessmentStatusSchema>;
    vitals: z.infer<typeof AssessmentVitalsSchema>;
    sections: {
      personalHistory: z.infer<typeof PersonalHistorySectionSchema>;
      familyHistory: z.infer<typeof FamilyHistorySectionSchema>;
      medicalHistory: z.infer<typeof MedicalHistorySectionSchema>;
      foodPreferences: z.infer<typeof FoodPreferencesSectionSchema>;
      dietaryHabits: z.infer<typeof DietaryHabitsSectionSchema>;
      obesityActivity: z.infer<typeof ObesityActivitySectionSchema>;
    };
    rawPayload: Record<string, unknown>;
    identityStatus?: string;
    conflictDetails?: Record<string, unknown>;
  }): Promise<{ assessmentId: string }>;

  getAssessmentById(id: string): Promise<Record<string, unknown> | null>;

  updateAssessmentStatus(
    id: string,
    status: z.infer<typeof AssessmentStatusSchema>,
    updates?: {
      patientId?: string;
      reviewedBy?: string;
      notes?: string;
    }
  ): Promise<void>;
}
