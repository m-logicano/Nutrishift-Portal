import type {
  AiClinicalPoint,
  AnalysisValidationDefect,
  InternalFormSchemaDefinition,
  SectionAiAnalysisEntry,
} from '../domain/assessment.types';

export interface ValidateSectionAiResult {
  readonly sanitizedSections: Record<string, SectionAiAnalysisEntry>;
  readonly defects: readonly AnalysisValidationDefect[];
}

function sanitizePointsFieldIds(
  sectionId: string,
  points: readonly AiClinicalPoint[],
  validFieldIds: ReadonlySet<string>,
  strictValidation: boolean,
  defects: AnalysisValidationDefect[]
): AiClinicalPoint[] {
  return points.map((pt) => {
    const cleanFieldIds: string[] = [];
    for (const fid of pt.fieldIds) {
      if (validFieldIds.has(fid)) {
        cleanFieldIds.push(fid);
      } else {
        defects.push({
          code: 'INVALID_FIELD_REF',
          sectionId,
          fieldId: fid,
          message: `Referenced fieldId "${fid}" does not exist in schema section "${sectionId}"`,
        });
        if (!strictValidation) {
          cleanFieldIds.push(fid);
        }
      }
    }
    return {
      ...pt,
      fieldIds: cleanFieldIds,
    };
  });
}

/**
 * Validates inbound section AI analysis entries against the authoritative DB formSchema.
 * Flags missing schema sections, unknown sections, and hallucinated fieldIds cleanly.
 */
export function validateSectionAiAgainstFormSchema(
  sections: Readonly<Record<string, SectionAiAnalysisEntry>>,
  formSchema: InternalFormSchemaDefinition | null | undefined
): ValidateSectionAiResult {
  const schemaSections = formSchema?.sections ?? [];
  if (schemaSections.length === 0) {
    return {
      sanitizedSections: { ...sections },
      defects: [],
    };
  }

  const strictValidation = formSchema?.analysisConfig?.strictValidation ?? true;
  const sectionFieldsMap = new Map<string, Set<string>>();
  for (const sec of schemaSections) {
    sectionFieldsMap.set(
      sec.id,
      new Set(sec.fields.map((f) => f.id))
    );
  }

  const defects: AnalysisValidationDefect[] = [];
  const sanitizedSections: Record<string, SectionAiAnalysisEntry> = {};

  for (const [key, entry] of Object.entries(sections)) {
    const targetSectionId = entry.sectionId || key;
    const validFieldIds = sectionFieldsMap.get(targetSectionId);

    if (!validFieldIds) {
      defects.push({
        code: 'UNKNOWN_SECTION',
        sectionId: targetSectionId,
        message: `AI payload referenced unknown section "${targetSectionId}" not defined in formSchema`,
      });
      if (!strictValidation) {
        sanitizedSections[key] = entry;
      }
      continue;
    }

    const validMatchedFields = entry.matchedFields.filter((mf) => {
      if (validFieldIds.has(mf.fieldId)) return true;
      defects.push({
        code: 'INVALID_FIELD_REF',
        sectionId: targetSectionId,
        fieldId: mf.fieldId,
        message: `Matched field "${mf.fieldId}" does not exist in schema section "${targetSectionId}"`,
      });
      return !strictValidation;
    });

    const allowedBuckets = new Set(
      formSchema?.analysisConfig?.outputStructure ?? ['pros', 'cons', 'suggestedActions']
    );

    sanitizedSections[key] = {
      ...entry,
      sectionId: targetSectionId,
      pros:
        !strictValidation || allowedBuckets.has('pros')
          ? sanitizePointsFieldIds(targetSectionId, entry.pros, validFieldIds, strictValidation, defects)
          : [],
      cons:
        !strictValidation || allowedBuckets.has('cons')
          ? sanitizePointsFieldIds(targetSectionId, entry.cons, validFieldIds, strictValidation, defects)
          : [],
      suggestedActions:
        !strictValidation || allowedBuckets.has('suggestedActions')
          ? sanitizePointsFieldIds(
              targetSectionId,
              entry.suggestedActions,
              validFieldIds,
              strictValidation,
              defects
            )
          : [],
      matchedFields: validMatchedFields,
    };
  }

  const presentSectionIds = new Set(
    Object.values(sanitizedSections).map((entry) => entry.sectionId)
  );
  for (const sec of schemaSections) {
    if (!presentSectionIds.has(sec.id)) {
      defects.push({
        code: 'MISSING_SECTION',
        sectionId: sec.id,
        message: `Expected formSchema section "${sec.id}" was omitted from AI analysis payload`,
      });
    }
  }

  return { sanitizedSections, defects };
}
