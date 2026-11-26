import { z } from 'zod';
import {
  ExtractionConfidenceSchema,
  type ExtractableFieldDescriptor,
} from './structured-extractor.types';

/**
 * Formats a single field descriptor into an unambiguous extraction directive.
 */
function formatFieldInstruction(field: ExtractableFieldDescriptor): string {
  const unitText = field.unit ? ` (unit: ${field.unit})` : '';
  const boundsText =
    field.min !== undefined || field.max !== undefined
      ? ` [valid range: ${field.min ?? '-inf'}..${field.max ?? '+inf'}]`
      : '';
  const enumText = field.enumOptions?.length
    ? ` [allowed options: ${field.enumOptions.join(', ')}]`
    : '';
  return `- "${field.key}" (${field.labelEn} / ${field.labelAr}): type=${field.dataType}${unitText}${boundsText}${enumText}`;
}

/**
 * Builds an AI extraction prompt dynamically from field metadata descriptors.
 * Guarantees prompt instructions never drift from the Zod extraction schema.
 */
export function buildStructuredExtractionPrompt(
  fieldDescriptors: readonly ExtractableFieldDescriptor[],
  supplementaryHint?: string
): string {
  const extractable = fieldDescriptors.filter((field) => field.aiExtractable);
  if (extractable.length === 0) {
    throw new Error('Cannot build extraction prompt without at least one aiExtractable field.');
  }

  const lines = [
    'You are a strict clinical document OCR and structured data extraction engine.',
    'Extract ONLY explicitly printed or clearly visible values from the attached document.',
    'For every field below, return { value, confidence ("high"|"medium"|"low"), sourceSnippet }.',
    'If a field is missing, obscured, or unreadable, set value to null and confidence to "low". Never invent numbers.',
    '',
    'Target Fields:',
    ...extractable.map(formatFieldInstruction),
  ];

  if (supplementaryHint && supplementaryHint.trim().length > 0) {
    lines.push('', 'Additional Context:', supplementaryHint.trim());
  }

  return lines.join('\n');
}

/**
 * Wraps an object schema into a per-field extraction envelope schema
 * holding { value, confidence, sourceSnippet } for every extracted field key.
 */
export function buildExtractionEnvelopeSchema(
  responseSchema: z.ZodTypeAny
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  if (!(responseSchema instanceof z.ZodObject)) {
    throw new Error('Structured extraction responseSchema must be a z.ZodObject.');
  }

  const shape = responseSchema.shape as Record<string, z.ZodTypeAny>;
  const wrappedShape: Record<string, z.ZodTypeAny> = {};

  for (const [key, fieldSchema] of Object.entries(shape)) {
    wrappedShape[key] = z.object({
      value: fieldSchema.nullable(),
      confidence: ExtractionConfidenceSchema,
      sourceSnippet: z.string().nullable(),
    });
  }

  return z.object(wrappedShape);
}

export interface DiagnosticPromptTestHint {
  readonly testNameEn: string;
  readonly testNameAr: string;
  readonly expectedAnalytes: readonly {
    readonly analyteName: string;
    readonly canonicalUnit: string | null;
  }[];
}

/**
 * Builds a schema-driven multimodal extraction prompt for external multi-page
 * laboratory, imaging, and diagnostic investigation reports.
 */
export function buildMultiPanelDiagnosticPrompt(params: {
  readonly domain: 'laboratory' | 'imaging' | 'other';
  readonly orderedTestHints: readonly DiagnosticPromptTestHint[];
  readonly supplementaryHint?: string;
}): string {
  const lines = [
    'You are a strict clinical diagnostic OCR and structured extraction engine.',
    'Analyze ALL attached pages/images belonging to this patient diagnostic report.',
    'Extract ONLY explicitly printed values, units, reference intervals, and clinician impressions.',
    'Never invent numbers or extrapolate missing analytes. Preserve original units verbatim (e.g., mg/dL, mmol/L, %).',
    'Set overallReadability to "unreadable" if pages are too blurry, cut off, or non-diagnostic.',
  ];

  if (params.domain === 'laboratory') {
    lines.push(
      'For laboratory reports: populate extractedObservations with each individual measured analyte.',
      'Do NOT emit decorative section headers without numeric/qualitative results as measurements.',
      'Keep true sub-parameters (e.g., CBC Hb, WBC, PLT) linked via rawTestGroupName.'
    );
  } else {
    lines.push(
      'For imaging or diagnostic procedure reports: populate imagingReport with modality, bodyRegion, radiologistName, findings, and conclusion.'
    );
  }

  if (params.orderedTestHints.length > 0) {
    lines.push('', 'Ordered Tests Context (prioritize extracting these if present):');
    for (const hint of params.orderedTestHints) {
      const analyteSummary = hint.expectedAnalytes
        .map((a) => (a.canonicalUnit ? `${a.analyteName} [${a.canonicalUnit}]` : a.analyteName))
        .join(', ');
      lines.push(`- ${hint.testNameEn} (${hint.testNameAr})${analyteSummary ? `: ${analyteSummary}` : ''}`);
    }
  }

  if (params.supplementaryHint && params.supplementaryHint.trim().length > 0) {
    lines.push('', 'Additional Context:', params.supplementaryHint.trim());
  }

  return lines.join('\n');
}
