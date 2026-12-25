import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { SEEDED_ASSESSMENT_FORMS } from '@/config/forms/seed-catalog';
import type {
  AssessmentModality,
  AssessmentPrefillVitals,
  InternalFormSchemaDefinition,
  UrlParamsMapping,
} from '@/modules/assessments/domain/assessment.types';
import { collectOmittedUrlKeysForModality } from '@/modules/assessments/domain/evaluate-prerequisites';
import {
  collectSchemaPrefillBindings,
  resolvePrefillValueMap,
} from '@/modules/assessments/domain/prefill-vitals';

export interface BuildAssessmentUrlInput {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientPhone?: string;
  patientEmail?: string | null;
  vitals?: AssessmentPrefillVitals | null;
  modality?: AssessmentModality | null;
  formId?: string;
  baseFormUrl?: string;
  urlParamsMapping?: Partial<UrlParamsMapping>;
  formSchema?: InternalFormSchemaDefinition | null;
}

function resolveUrlParamsMapping(
  seedParams?: Partial<UrlParamsMapping>,
  overrideParams?: Partial<UrlParamsMapping>
): UrlParamsMapping {
  const defaults = ASSESSMENT_CONFIG.filloutUrlParams;
  return {
    codeKey: overrideParams?.codeKey || seedParams?.codeKey || defaults.codeKey,
    appointmentKey: overrideParams?.appointmentKey || seedParams?.appointmentKey || defaults.appointmentKey,
    phoneKey: overrideParams?.phoneKey || seedParams?.phoneKey || defaults.phoneKey,
    nameKey: overrideParams?.nameKey || seedParams?.nameKey || defaults.nameKey,
  };
}

function appendSchemaBindings(
  params: URLSearchParams,
  schema: InternalFormSchemaDefinition | null | undefined,
  input: BuildAssessmentUrlInput
): void {
  const bindings = collectSchemaPrefillBindings(schema);
  if (bindings.length === 0) return;

  const omittedKeys = collectOmittedUrlKeysForModality(schema, input.modality);
  const valueMap = resolvePrefillValueMap({
    patientCode: input.patientId,
    appointmentId: input.appointmentId,
    patientPhone: input.patientPhone,
    patientName: input.patientName,
    patientEmail: input.patientEmail,
    vitals: input.vitals,
  });

  for (const binding of bindings) {
    if (omittedKeys.has(binding.source)) {
      continue;
    }
    const paramKey = binding.urlParamKey || binding.fieldId;
    const val = valueMap[binding.source];
    if (paramKey && val !== undefined && !params.has(paramKey)) {
      params.set(paramKey, String(val));
    }
  }
}

function appendQueryToBaseUrl(baseUrl: string, formId: string, queryStr: string): string {
  const defaultBase = ASSESSMENT_CONFIG.filloutBaseUrl;
  const isBareRoot = baseUrl === defaultBase || baseUrl === `${defaultBase}/`;
  const urlWithForm = isBareRoot ? `${defaultBase.replace(/\/+$/, '')}/${formId}` : baseUrl;
  if (!queryStr) return urlWithForm;
  const separator = urlWithForm.includes('?') ? '&' : '?';
  return `${urlWithForm}${separator}${queryStr}`;
}

/**
 * Pure isomorphic URL builder supporting Fillout, Tally, Google Forms, and native portal routes.
 * Base identity keys come from urlParams; vitals, email, and custom fields are driven by formSchema.
 */
export function buildPersonalizedAssessmentUrl(input: BuildAssessmentUrlInput): string {
  const defaultBase = ASSESSMENT_CONFIG.filloutBaseUrl;
  const rawFormId = input.formId || ASSESSMENT_CONFIG.primaryFormId;
  const formId = rawFormId === '3-symptoms-complain-form' ? 'aevNFNY2Gcus' : rawFormId;
  const seedForm = SEEDED_ASSESSMENT_FORMS.find((f) => f.formId === formId);

  const rawBase =
    input.baseFormUrl && input.baseFormUrl.trim() !== defaultBase
      ? input.baseFormUrl.trim()
      : seedForm?.baseUrl;

  if (!rawBase) {
    throw new Error(
      `[buildPersonalizedAssessmentUrl] Cannot build assessment URL: unknown formId "${formId}" and no baseFormUrl was provided.`
    );
  }

  const keys = resolveUrlParamsMapping(seedForm?.urlParams, input.urlParamsMapping);
  const schema = input.formSchema ?? seedForm?.formSchema;
  const params = new URLSearchParams();

  if (input.patientId) params.set(keys.codeKey, input.patientId);
  if (input.appointmentId) params.set(keys.appointmentKey, input.appointmentId);
  if (input.patientPhone !== undefined && input.patientPhone !== null) {
    params.set(keys.phoneKey, input.patientPhone);
  }
  if (input.patientName) params.set(keys.nameKey, input.patientName);
  if (input.modality && input.modality !== 'unassigned') {
    params.set(ASSESSMENT_CONFIG.filloutUrlParams.modalityKey, input.modality);
  }

  appendSchemaBindings(params, schema, input);
  return appendQueryToBaseUrl(rawBase.trim(), formId, params.toString());
}
