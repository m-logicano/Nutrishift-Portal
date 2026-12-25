import type { PrefillSourceKey } from '@/config/assessments';
import type {
  AssessmentModality,
  InternalFormSchemaDefinition,
} from './assessment.types';
import {
  resolvePrefillValueMap,
  type PrefillValueContext,
} from './prefill-vitals';

export interface PrerequisiteEvaluationResult {
  satisfied: boolean;
  missingKeys: PrefillSourceKey[];
  omitUrlKeys: PrefillSourceKey[];
  matchedModality: AssessmentModality;
  blockDispatch: boolean;
  holdAiAnalysisIfMissing: boolean;
}

/**
 * Fail-loud error thrown when a form cannot be dispatched because required prerequisites are missing.
 */
export class AssessmentPrerequisitesBlockedError extends Error {
  readonly formId: string;
  readonly modality: AssessmentModality;
  readonly missingKeys: PrefillSourceKey[];

  constructor(formId: string, modality: AssessmentModality, missingKeys: PrefillSourceKey[]) {
    super(
      `[AssessmentPrerequisitesBlocked] Form "${formId}" cannot be sent for modality "${modality}". Missing: ${missingKeys.join(', ')}`
    );
    this.name = 'AssessmentPrerequisitesBlockedError';
    this.formId = formId;
    this.modality = modality;
    this.missingKeys = missingKeys;
  }
}

/**
 * Collects declarative URL keys that should be omitted from prefilled links for the given modality.
 */
export function collectOmittedUrlKeysForModality(
  formSchema: InternalFormSchemaDefinition | null | undefined,
  modality?: AssessmentModality | null
): Set<PrefillSourceKey> {
  const omitted = new Set<PrefillSourceKey>();
  if (!formSchema?.dispatchRequirements?.rules?.length || !modality || modality === 'unassigned') {
    return omitted;
  }
  for (const rule of formSchema.dispatchRequirements.rules) {
    if (rule.modalities.includes(modality)) {
      for (const key of rule.omitUrlKeys ?? []) {
        omitted.add(key);
      }
    }
  }
  return omitted;
}

/**
 * Evaluates modality-scoped dispatch & AI-analysis prerequisites against available prefill context.
 */
export function evaluateFormPrerequisites(input: {
  formSchema?: InternalFormSchemaDefinition | null;
  modality: AssessmentModality;
  prefill: PrefillValueContext;
}): PrerequisiteEvaluationResult {
  const rules = input.formSchema?.dispatchRequirements?.rules ?? [];
  if (rules.length === 0 || input.modality === 'unassigned') {
    return {
      satisfied: true,
      missingKeys: [],
      omitUrlKeys: [],
      matchedModality: input.modality,
      blockDispatch: false,
      holdAiAnalysisIfMissing: false,
    };
  }

  const matchingRules = rules.filter((r) => r.modalities.includes(input.modality as 'online-care' | 'physical-clinic'));
  if (matchingRules.length === 0) {
    return {
      satisfied: true,
      missingKeys: [],
      omitUrlKeys: [],
      matchedModality: input.modality,
      blockDispatch: false,
      holdAiAnalysisIfMissing: false,
    };
  }

  const valueMap = resolvePrefillValueMap(input.prefill);
  const missingSet = new Set<PrefillSourceKey>();
  const omitSet = new Set<PrefillSourceKey>();
  let blockDispatch = false;
  let holdAiAnalysisIfMissing = false;

  for (const rule of matchingRules) {
    if (rule.blockDispatch) blockDispatch = true;
    if (rule.holdAiAnalysisIfMissing) holdAiAnalysisIfMissing = true;
    for (const omitKey of rule.omitUrlKeys ?? []) {
      omitSet.add(omitKey);
    }
    for (const reqKey of rule.requiredKeys) {
      if (valueMap[reqKey] === undefined) {
        missingSet.add(reqKey);
      }
    }
  }

  const missingKeys = Array.from(missingSet);
  return {
    satisfied: missingKeys.length === 0,
    missingKeys,
    omitUrlKeys: Array.from(omitSet),
    matchedModality: input.modality,
    blockDispatch,
    holdAiAnalysisIfMissing,
  };
}
