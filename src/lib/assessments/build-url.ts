import { ASSESSMENT_CONFIG } from '@/config/assessments';

export interface BuildAssessmentUrlInput {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientPhone?: string;
  formId?: string;
  baseFormUrl?: string;
}

/**
 * Pure isomorphic Fillout URL builder shared between backend dispatchers and UI actions.
 */
export function buildPersonalizedAssessmentUrl(input: BuildAssessmentUrlInput): string {
  const baseUrl = input.baseFormUrl || ASSESSMENT_CONFIG.filloutBaseUrl;
  const formId = input.formId || ASSESSMENT_CONFIG.primaryFormId;
  const keys = ASSESSMENT_CONFIG.filloutUrlParams;

  const params = new URLSearchParams({
    [keys.codeKey]: input.patientId,
    [keys.appointmentKey]: input.appointmentId,
    [keys.phoneKey]: input.patientPhone ?? '',
    [keys.nameKey]: input.patientName,
  });

  return `${baseUrl}/${formId}?${params.toString()}`;
}
