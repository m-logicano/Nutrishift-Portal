/**
 * Feature 091 Contract: Dynamic Form Schema Presentation
 *
 * Defines the public interfaces and prop types for the schema-driven assessment detail view.
 */

import { z } from 'zod';
import type { AdminUiLocale } from '@/config/locale';
import type {
  AssessmentStatus,
  AssessmentSyncState,
  AssessmentType,
  AssessmentVitals,
  InternalFormFieldType,
  InternalFormSection,
  RawUnmappedQuestion,
} from '@/modules/assessments/domain/assessment.types';
import type { UnifiedFoodRecallAnalysis, FoodRecallScope } from '@/modules/assessments/domain/food-recall.types';
import type { SymptomsComplaintSections } from '@/modules/assessments/domain/symptoms-complaint.types';

export const FormFieldValueSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.enum([
    'text',
    'number',
    'textarea',
    'select',
    'radio',
    'checkbox',
    'date',
    'scale',
  ]),
  icon: z.string().optional(),
  value: z.unknown(),
  formattedDisplay: z.string(),
  unit: z.string().optional(),
});

export type FormFieldValue = z.infer<typeof FormFieldValueSchema>;

export const DynamicFormSectionPropsSchema = z.object({
  section: z.custom<InternalFormSection>(),
  sectionData: z.record(z.string(), z.unknown()),
  locale: z.enum(['ar', 'en']).default('ar'),
  fieldIcons: z.record(z.string(), z.string()).optional(),
});

export interface DynamicFormSectionCardProps {
  readonly section: InternalFormSection;
  readonly sectionData: Record<string, unknown>;
  readonly locale?: AdminUiLocale;
  readonly fieldIcons?: Record<string, string>;
}

export interface DynamicFormSchemaRendererProps {
  readonly sections: readonly InternalFormSection[];
  readonly allSectionsData: Record<string, unknown>;
  readonly rawUnmappedQuestions?: readonly RawUnmappedQuestion[];
  readonly locale?: AdminUiLocale;
  readonly fieldIcons?: Record<string, string>;
}

export interface FoodRecallTelemetryBannerProps {
  readonly analysis: UnifiedFoodRecallAnalysis;
  readonly scope: FoodRecallScope;
  readonly locale?: AdminUiLocale;
}

export interface AssessmentDetailViewPolymorphicProps {
  readonly assessmentId: string;
  readonly displayTitle: string;
  readonly formTitle: string;
  readonly assessmentType: AssessmentType;
  readonly recallScope?: FoodRecallScope | null;
  readonly docStatus: AssessmentStatus;
  readonly dateLabel: string;
  readonly patientId: string | null;
  readonly patientName: string | null;
  readonly patientPhone: string | null;
  readonly version: number;
  readonly conflictReason: string | null;
  readonly staffNotes: string | null;
  readonly syncStatus: AssessmentSyncState | null;
  readonly vitals: AssessmentVitals;
  
  // Dynamic Schema Sections
  readonly schemaSections: readonly InternalFormSection[];
  readonly sectionsData: Record<string, unknown>;
  
  // Specialized Domain Payloads
  readonly foodRecallAnalysis?: UnifiedFoodRecallAnalysis | null;
  readonly chiefComplaints?: SymptomsComplaintSections['chiefComplaints'] | null;
  
  // Unmapped fallback
  readonly rawUnmappedQuestions: readonly RawUnmappedQuestion[];
  readonly fieldIcons?: Record<string, string>;
  readonly locale?: AdminUiLocale;
}
