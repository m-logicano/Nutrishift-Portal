/**
 * Contract: Declarative Form Config Schema
 * Feature: 049-patient-assessment-system
 */

import { z } from 'zod';

export type SectionFieldDestination =
  | 'personalHistory'
  | 'familyHistory'
  | 'medicalHistory'
  | 'foodPreferences'
  | 'dietaryHabits'
  | 'obesityActivity';

export interface WidgetMappingRule {
  widgetId: string;
  fieldKey: string;
  section: SectionFieldDestination;
  targetKey: string;
  transform?: 'string' | 'number' | 'boolean' | 'string_array' | 'date';
  /** If true, field is strictly read-only verification data and never mutates master profile */
  isVerificationOnly?: boolean;
}

export interface VitalExtractionRule {
  vital: 'heightCm' | 'weightKg' | 'age' | 'gender';
  widgetIds: string[];
  nameKeywords: string[];
  min?: number;
  max?: number;
}

export interface ClinicalFlagRule {
  flag:
    | 'hasChronicDiseases'
    | 'hasMedications'
    | 'hasAllergies'
    | 'isPregnantOrLactating';
  widgetIds: string[];
  triggerValues: string[];
  notesWidgetId?: string;
}

export interface FormConfigDefinition {
  formId: string;
  formName: string;
  platform: 'fillout' | 'tally' | 'internal';
  urlParams: {
    codeKey: string;
    phoneKey: string;
    nameKey: string;
  };
  /**
   * Essential identity bridging fields strictly retained from Step 1.
   * All other demographic fields (email, job, marital status) are marked in omittedWidgetIds.
   */
  identityFields: {
    codeWidgetId: string;   // cak1eFkvnM6bHomhVbxaUF
    phoneWidgetId: string;  // uLGaRgaWL9N6MuwWLSoddE
    nameWidgetId: string;   // epUeujBqgnAPFFc3mQGyJk
  };
  /**
   * Clinical bio-markers retained from Step 1 for formulas
   */
  clinicalBioFields: {
    ageWidgetId: string;    // qg1B5gzqfYsoYd3uQFMup1
    genderWidgetId: string; // q_gender
  };
  /**
   * Redundant fields explicitly omitted/ignored to prevent double entry
   */
  omittedWidgetIds: string[];
  mappings: WidgetMappingRule[];
  vitals: VitalExtractionRule[];
  clinicalFlags: ClinicalFlagRule[];
}
