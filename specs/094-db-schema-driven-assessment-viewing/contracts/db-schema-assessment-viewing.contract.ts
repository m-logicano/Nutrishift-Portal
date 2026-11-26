/**
 * Feature 094 Contract: DB-Schema-Driven Assessment Viewing & Field Resolution
 */

import type { AdminUiLocale } from '@/config/locale';
import type {
  AssessmentFormDefinition,
  AssessmentVitals,
  InternalFormField,
  InternalFormSection,
  RawUnmappedQuestion,
} from '@/modules/assessments/domain/assessment.types';

export interface AssessmentSubmittedIdentity {
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
  readonly patientEmail?: string | null;
}

export interface ResolveFieldValueContext {
  readonly field: InternalFormField;
  readonly sectionId: string;
  readonly sectionsData: Record<string, unknown>;
  readonly vitals?: AssessmentVitals | null;
  readonly submittedIdentity?: AssessmentSubmittedIdentity | null;
  readonly rawUnmappedQuestions?: readonly RawUnmappedQuestion[];
}

export interface DynamicFormSchemaRendererContractProps {
  readonly sections: readonly InternalFormSection[];
  readonly allSectionsData: Record<string, unknown>;
  readonly vitals?: AssessmentVitals | null;
  readonly submittedIdentity?: AssessmentSubmittedIdentity | null;
  readonly rawUnmappedQuestions?: readonly RawUnmappedQuestion[];
  readonly locale?: AdminUiLocale;
  readonly fieldIcons?: Record<string, string>;
  readonly missingSchemaFormId?: string | null;
}

export type FormCatalogLookupMap = Readonly<Record<string, AssessmentFormDefinition>>;
