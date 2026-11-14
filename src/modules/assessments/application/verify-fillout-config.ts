import { z } from 'zod';
import type { FormConfigDefinition } from '@/config/forms/evu5SnvQzaus.config';

export const FilloutQuestionEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().default(''),
  type: z.string().default('Unknown'),
  value: z.unknown().optional(),
});

export type FilloutQuestionEntry = z.infer<typeof FilloutQuestionEntrySchema>;

export const VerifyFilloutConfigResultSchema = z.object({
  formId: z.string(),
  source: z.enum(['fillout_api', 'sample_payload']),
  totalQuestionsInspected: z.number().int().nonnegative(),
  matchedWidgets: z.array(
    z.object({
      configKey: z.string(),
      widgetId: z.string(),
      questionName: z.string(),
      questionType: z.string(),
    })
  ),
  missingConfiguredWidgets: z.array(
    z.object({
      configKey: z.string(),
      configuredWidgetId: z.string(),
      isLikelyPlaceholder: z.boolean(),
    })
  ),
  unmappedFormQuestions: z.array(
    z.object({
      widgetId: z.string(),
      questionName: z.string(),
      questionType: z.string(),
    })
  ),
  hasBlockingPlaceholders: z.boolean(),
});

export type VerifyFilloutConfigResult = z.infer<typeof VerifyFilloutConfigResultSchema>;

interface ConfiguredWidgetRef {
  configKey: string;
  widgetId: string;
}

const PLACEHOLDER_WIDGET_PATTERN =
  /^q_|_widget$|_check$|_notes$|^(?:fam|meds|allergies|surgeries|smoking|sleep|emotional|fav|disliked|sweets|meals|water|fast|weight|target|activity|chronic|pregnancy)_/i;

export function isLikelyPlaceholderWidgetId(widgetId: string): boolean {
  const trimmed = widgetId.trim();
  if (!trimmed) return true;
  if (PLACEHOLDER_WIDGET_PATTERN.test(trimmed)) return true;
  if (trimmed.includes('_') || trimmed.includes(' ')) return true;
  return false;
}

function collectConfiguredWidgets(config: FormConfigDefinition): ConfiguredWidgetRef[] {
  const refs: ConfiguredWidgetRef[] = [];

  if (config.identityFields) {
    refs.push(
      { configKey: 'identityFields.codeWidgetId', widgetId: config.identityFields.codeWidgetId },
      { configKey: 'identityFields.phoneWidgetId', widgetId: config.identityFields.phoneWidgetId },
      { configKey: 'identityFields.nameWidgetId', widgetId: config.identityFields.nameWidgetId }
    );
  }

  if (config.clinicalBioFields) {
    refs.push(
      { configKey: 'clinicalBioFields.ageWidgetId', widgetId: config.clinicalBioFields.ageWidgetId },
      { configKey: 'clinicalBioFields.genderWidgetId', widgetId: config.clinicalBioFields.genderWidgetId }
    );
  }

  for (const vital of config.vitals) {
    vital.widgetIds.forEach((widgetId, idx) => {
      refs.push({ configKey: `vitals.${vital.vital}[${idx}]`, widgetId });
    });
  }

  for (const flagRule of config.clinicalFlags) {
    flagRule.widgetIds.forEach((widgetId, idx) => {
      refs.push({ configKey: `clinicalFlags.${flagRule.flag}[${idx}]`, widgetId });
    });
    if (flagRule.notesWidgetId) {
      refs.push({
        configKey: `clinicalFlags.${flagRule.flag}.notesWidgetId`,
        widgetId: flagRule.notesWidgetId,
      });
    }
  }

  for (const mapping of config.mappings) {
    refs.push({
      configKey: `mappings.${mapping.section}.${mapping.targetKey}`,
      widgetId: mapping.widgetId,
    });
  }

  return refs;
}

const QuestionsContainerSchema = z.union([
  z.object({ questions: z.array(FilloutQuestionEntrySchema) }),
  z.object({ submission: z.object({ questions: z.array(FilloutQuestionEntrySchema) }) }),
  z.object({
    responses: z.array(z.object({ questions: z.array(FilloutQuestionEntrySchema) })).min(1),
  }),
]);

export function extractQuestionsFromFilloutJson(rawJson: unknown): FilloutQuestionEntry[] {
  const parsed = QuestionsContainerSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error(
      `[verify-fillout-config] Expected Fillout JSON containing questions array (top-level, submission.questions, or responses[0].questions): ${parsed.error.message}`
    );
  }

  if ('questions' in parsed.data) {
    return parsed.data.questions;
  }
  if ('submission' in parsed.data) {
    return parsed.data.submission.questions;
  }
  return parsed.data.responses[0].questions;
}

export function auditFilloutConfigAgainstQuestions(
  config: FormConfigDefinition,
  questions: FilloutQuestionEntry[],
  source: 'fillout_api' | 'sample_payload'
): VerifyFilloutConfigResult {
  const questionsById = new Map<string, FilloutQuestionEntry>();
  for (const q of questions) {
    questionsById.set(q.id, q);
  }

  const configuredRefs = collectConfiguredWidgets(config);
  const configuredIds = new Set(configuredRefs.map((ref) => ref.widgetId));
  const omittedIds = new Set(config.omittedWidgetIds ?? []);

  const matchedWidgets: VerifyFilloutConfigResult['matchedWidgets'] = [];
  const missingConfiguredWidgets: VerifyFilloutConfigResult['missingConfiguredWidgets'] = [];

  for (const ref of configuredRefs) {
    const matched = questionsById.get(ref.widgetId);
    if (matched) {
      matchedWidgets.push({
        configKey: ref.configKey,
        widgetId: ref.widgetId,
        questionName: matched.name,
        questionType: matched.type,
      });
    } else {
      missingConfiguredWidgets.push({
        configKey: ref.configKey,
        configuredWidgetId: ref.widgetId,
        isLikelyPlaceholder: isLikelyPlaceholderWidgetId(ref.widgetId),
      });
    }
  }

  const unmappedFormQuestions: VerifyFilloutConfigResult['unmappedFormQuestions'] = questions
    .filter((q) => !configuredIds.has(q.id) && !omittedIds.has(q.id))
    .map((q) => ({
      widgetId: q.id,
      questionName: q.name,
      questionType: q.type,
    }));

  const hasBlockingPlaceholders = missingConfiguredWidgets.some((m) => m.isLikelyPlaceholder);

  return VerifyFilloutConfigResultSchema.parse({
    formId: config.formId,
    source,
    totalQuestionsInspected: questions.length,
    matchedWidgets,
    missingConfiguredWidgets,
    unmappedFormQuestions,
    hasBlockingPlaceholders,
  });
}
