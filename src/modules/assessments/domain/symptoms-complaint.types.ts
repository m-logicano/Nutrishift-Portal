/**
 * Domain types for 3-Symptoms Complaint Form
 * Feature: 089-symptoms-complaint-form
 */

import { z } from 'zod';
import type { IFormSchemaAdapter, WebhookQuestion, ExtractedVitals } from '@/config/forms/registry';

export const ChiefComplaintItemSchema = z.object({
  order: z.number().int().min(1).max(3),
  symptom: z.string().min(1, 'Symptom title is required'),
  severity: z.union([z.number().min(1).max(10), z.string()]).nullable().optional(),
  duration: z.string().nullable().optional(),
  aggravatingFactors: z.string().nullable().optional(),
  relievingFactors: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const SymptomsComplaintSectionsSchema = z
  .object({
    chiefComplaints: z.object({
      items: z.array(ChiefComplaintItemSchema),
      submittedAt: z.string().optional(),
      totalReported: z.number().int().min(0).max(3),
      patientGeneralRemarks: z.string().nullable().optional(),
    }),
    personal_and_complaint: z.record(z.string(), z.unknown()).optional(),
    anemia_symptoms: z.record(z.string(), z.unknown()).optional(),
    musculoskeletal_symptoms: z.record(z.string(), z.unknown()).optional(),
    gi_colon_health: z.record(z.string(), z.unknown()).optional(),
    kidney_urinary_health: z.record(z.string(), z.unknown()).optional(),
    vitals: z
      .object({
        weightKg: z.number().nullable().optional(),
        heightCm: z.number().nullable().optional(),
        age: z.number().nullable().optional(),
        gender: z.enum(['Male', 'Female', 'Other']).nullable().optional(),
      })
      .optional(),
    genericQA: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

export type ChiefComplaintItem = z.infer<typeof ChiefComplaintItemSchema>;
export type SymptomsComplaintSections = z.infer<typeof SymptomsComplaintSectionsSchema>;

export const PinnedSymptomsSnapshotSchema = z.object({
  assessmentId: z.string().uuid(),
  submittedAt: z.string().optional(),
  pinnedAt: z.string(),
  pinnedBy: z.string(),
  totalReported: z.number().int().min(0).max(3),
  items: z.array(
    z.object({
      order: z.number().int().min(1).max(3),
      symptom: z.string(),
      severity: z.union([z.number().min(1).max(10), z.string()]).nullable().optional(),
      duration: z.string().nullable().optional(),
      aggravatingFactors: z.string().nullable().optional(),
      relievingFactors: z.string().nullable().optional(),
      notes: z.string().nullable().optional(),
    })
  ),
  generalRemarks: z.string().nullable().optional(),
});

export type PinnedSymptomsSnapshot = z.infer<typeof PinnedSymptomsSnapshotSchema>;

export interface ISymptomsComplaintSchemaAdapter extends IFormSchemaAdapter {
  readonly adapterKey: 'symptoms_complaint_v1';
  extractSections(questions: WebhookQuestion[]): SymptomsComplaintSections;
  extractVitals(questions: WebhookQuestion[]): ExtractedVitals;
  computeCompleteness(questions: WebhookQuestion[]): number;
}
