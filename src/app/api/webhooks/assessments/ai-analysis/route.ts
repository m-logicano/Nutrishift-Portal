import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { CARE_CONFIG } from '@/config/care';
import { logAudit } from '@/lib/audit/logger';
import { sanitizeAndParseRecallJson } from '@/modules/assessments/application/sanitize-recall-json.service';
import { normalizeIncomingRecallAnalysis } from '@/modules/assessments/application/normalize-recall-ai-payload';
import { validateSectionAiAgainstFormSchema } from '@/modules/assessments/application/validate-section-ai.service';
import {
  AiCalculatedMetricsSchema,
  AiClinicalDataQualitySchema,
  AiClinicalPointSchema,
  AiMatchedFieldInsightSchema,
  AssessmentAiMetaSchema,
  SectionAiAnalysisEntrySchema,
  type AiCalculatedMetrics,
  type AiClinicalDataQuality,
  type AiClinicalPoint,
  type AssessmentAiMeta,
  type PatientAssessmentLedgerEntry,
  type SectionAiAnalysisEntry,
} from '@/modules/assessments/domain/assessment.types';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';

const InboundClinicalPointSchema = z.union([
  z.string().min(1),
  z.object({
    textAr: z.string().optional(),
    text_ar: z.string().optional(),
    textEn: z.string().optional(),
    text_en: z.string().optional(),
    fieldIds: z.array(z.string()).optional(),
    field_ids: z.array(z.string()).optional(),
  }),
]);

const InboundMatchedFieldSchema = z.object({
  fieldId: z.string().optional(),
  field_id: z.string().optional(),
  originalQuestion: z.string().optional(),
  original_question: z.string().optional(),
  valueSummary: z.string().optional(),
  value_summary: z.string().optional(),
  findingAr: z.string().optional(),
  finding_ar: z.string().optional(),
  findingEn: z.string().optional(),
  finding_en: z.string().optional(),
  severity: z.enum(['info', 'advisory', 'important', 'critical']).optional(),
});

const InboundSectionAiSchema = z.object({
  sectionId: z.string().optional(),
  summaryAr: z.string().optional(),
  summary_ar: z.string().optional(),
  summaryEn: z.string().optional(),
  summary_en: z.string().optional(),
  riskLevel: z.enum(['low', 'moderate', 'high', 'critical']).optional(),
  risk_level: z.enum(['low', 'moderate', 'high', 'critical']).optional(),
  pros: z.array(InboundClinicalPointSchema).optional(),
  cons: z.array(InboundClinicalPointSchema).optional(),
  suggestedActions: z.array(InboundClinicalPointSchema).optional(),
  suggested_actions: z.array(InboundClinicalPointSchema).optional(),
  highlights: z.array(z.string()).optional(),
  recommendations: z.array(z.string()).optional(),
  matchedFields: z.array(InboundMatchedFieldSchema).optional(),
  matched_fields: z.array(InboundMatchedFieldSchema).optional(),
  analyzedAt: z.string().optional(),
  model: z.string().optional(),
});

const InboundOverallSummarySchema = z.object({
  summaryAr: z.string().optional(),
  summary_ar: z.string().optional(),
  summaryEn: z.string().optional(),
  summary_en: z.string().optional(),
  clinicalRiskTier: z.string().optional(),
  clinical_risk_tier: z.string().optional(),
  priorityActions: z.array(z.string()).optional(),
  priority_actions: z.array(z.string()).optional(),
});

const InboundDataQualitySchema = z.object({
  redFlags: z.array(z.string()).optional(),
  red_flags: z.array(z.string()).optional(),
  missingInfoFlags: z.array(z.string()).optional(),
  missing_info_flags: z.array(z.string()).optional(),
  followUpChecklist: z.array(z.string()).optional(),
  follow_up_checklist: z.array(z.string()).optional(),
  dietitianReviewFlags: z.array(z.string()).optional(),
  dietitian_review_flags: z.array(z.string()).optional(),
});

const InboundCalculatedMetricsSchema = z.object({
  bmi: z.number().nullable().optional(),
  bmiClass: z.string().nullable().optional(),
  bmi_class: z.string().nullable().optional(),
  ibwKg: z.number().nullable().optional(),
  ibw_kg: z.number().nullable().optional(),
  adjBwKg: z.number().nullable().optional(),
  adj_bw_kg: z.number().nullable().optional(),
  bmrKcal: z.number().nullable().optional(),
  bmr_kcal: z.number().nullable().optional(),
  tdeeEstimatedKcal: z.number().nullable().optional(),
  tdee_estimated_kcal: z.number().nullable().optional(),
  proteinTargetRangeG: z.array(z.number()).optional(),
  protein_target_range_g: z.array(z.number()).optional(),
  fluidTargetRangeL: z.array(z.number()).optional(),
  fluid_target_range_l: z.array(z.number()).optional(),
  oneYearDeltaKg: z.number().nullable().optional(),
  one_year_delta_kg: z.number().nullable().optional(),
  yoyoAmplitudeKg: z.number().nullable().optional(),
  yoyo_amplitude_kg: z.number().nullable().optional(),
  eiBmrRatio: z.number().nullable().optional(),
  ei_bmr_ratio: z.number().nullable().optional(),
});

const AssessmentAiWebhookSchema = z.object({
  assessmentId: z.string().trim().min(1).optional(),
  assessment_id: z.string().trim().min(1).optional(),
  submissionId: z.string().trim().min(1).optional(),
  submission_id: z.string().trim().min(1).optional(),
  formId: z.string().trim().min(1).optional(),
  form_id: z.string().trim().min(1).optional(),
  patientId: z.string().trim().min(1).optional(),
  patient_id: z.string().trim().min(1).optional(),
  patientCode: z.string().trim().min(1).optional(),
  client_code: z.string().trim().min(1).optional(),
  patientPhone: z.string().trim().min(1).optional(),
  phone: z.string().trim().min(1).optional(),
  googleDocId: z.string().optional().nullable(),
  google_doc_id: z.string().optional().nullable(),
  googleDocUrl: z.string().optional().nullable(),
  google_doc_url: z.string().optional().nullable(),
  googleDriveJsonId: z.string().optional().nullable(),
  google_drive_json_id: z.string().optional().nullable(),
  googleDriveJsonUrl: z.string().optional().nullable(),
  google_drive_json_url: z.string().optional().nullable(),
  workflowId: z.string().optional().nullable(),
  workflow_id: z.string().optional().nullable(),
  executionId: z.string().optional().nullable(),
  execution_id: z.string().optional().nullable(),
  analyzedAt: z.string().optional().nullable(),
  analyzed_at: z.string().optional().nullable(),
  model: z.string().optional(),
  overallSummary: InboundOverallSummarySchema.optional(),
  overall_summary: InboundOverallSummarySchema.optional(),
  clinicalDataQuality: InboundDataQualitySchema.optional(),
  clinical_data_quality: InboundDataQualitySchema.optional(),
  calculatedMetrics: InboundCalculatedMetricsSchema.optional(),
  calculated_metrics: InboundCalculatedMetricsSchema.optional(),
  sections: z.record(z.string(), InboundSectionAiSchema).optional(),
  clinical_analysis: z.union([z.record(z.string(), z.unknown()), z.string()]).optional(),
});

function timingSafeEqualUtf8(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(actual, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyN8nAiWebhookSecret(
  headers: Headers,
  rawBody: string,
  options?: { envSecret?: string | null; isTestEnv?: boolean }
): { valid: boolean; httpStatus: 200 | 401 | 500; reason?: string } {
  const envSecret =
    options && 'envSecret' in options
      ? options.envSecret ?? undefined
      : process.env.N8N_WEBHOOK_SECRET;
  const isTestEnv = options?.isTestEnv ?? process.env.NODE_ENV === 'test';

  if (!envSecret) {
    if (isTestEnv) return { valid: true, httpStatus: 200 };
    return {
      valid: false,
      httpStatus: 500,
      reason: 'N8N_WEBHOOK_SECRET is not configured on server',
    };
  }

  const sigHeader = headers.get(ASSESSMENT_CONFIG.aiWebhook.signatureHeader);
  if (sigHeader) {
    const expectedHmac = createHmac('sha256', envSecret).update(rawBody).digest('hex');
    if (timingSafeEqualUtf8(expectedHmac, sigHeader.trim())) {
      return { valid: true, httpStatus: 200 };
    }
    return { valid: false, httpStatus: 401, reason: 'Invalid webhook HMAC signature' };
  }

  const secretHeader = headers.get(ASSESSMENT_CONFIG.aiWebhook.secretHeader);
  if (!secretHeader) {
    return { valid: false, httpStatus: 401, reason: 'Missing webhook authentication header' };
  }

  return timingSafeEqualUtf8(envSecret, secretHeader.trim())
    ? { valid: true, httpStatus: 200 }
    : { valid: false, httpStatus: 401, reason: 'Invalid webhook secret' };
}

function normalizeClinicalPoints(
  points: readonly z.infer<typeof InboundClinicalPointSchema>[] | undefined
): AiClinicalPoint[] {
  if (!points) return [];
  const normalized: AiClinicalPoint[] = [];
  for (const item of points) {
    if (typeof item === 'string') {
      const text = item.trim();
      if (text) normalized.push(AiClinicalPointSchema.parse({ textAr: text, fieldIds: [] }));
      continue;
    }
    const textAr = (item.textAr ?? item.text_ar ?? item.textEn ?? item.text_en ?? '').trim();
    if (!textAr) continue;
    const rawIds = item.fieldIds ?? item.field_ids ?? [];
    const fieldIds = rawIds.map((id) => id.trim()).filter(Boolean);
    normalized.push(
      AiClinicalPointSchema.parse({
        textAr,
        textEn: (item.textEn ?? item.text_en)?.trim() || undefined,
        fieldIds,
      })
    );
  }
  return normalized;
}

function normalizeDataQuality(
  raw?: z.infer<typeof InboundDataQualitySchema>
): AiClinicalDataQuality | undefined {
  if (!raw) return undefined;
  const clean = (arr?: string[]) => (arr ?? []).map((s) => s.trim()).filter(Boolean);
  return AiClinicalDataQualitySchema.parse({
    redFlags: clean(raw.redFlags ?? raw.red_flags),
    missingInfoFlags: clean(raw.missingInfoFlags ?? raw.missing_info_flags),
    followUpChecklist: clean(raw.followUpChecklist ?? raw.follow_up_checklist),
    dietitianReviewFlags: clean(raw.dietitianReviewFlags ?? raw.dietitian_review_flags),
  });
}

function normalizeCalculatedMetrics(
  raw?: z.infer<typeof InboundCalculatedMetricsSchema>
): AiCalculatedMetrics | undefined {
  if (!raw) return undefined;
  return AiCalculatedMetricsSchema.parse({
    bmi: raw.bmi ?? undefined,
    bmiClass: raw.bmiClass ?? raw.bmi_class ?? undefined,
    ibwKg: raw.ibwKg ?? raw.ibw_kg ?? undefined,
    adjBwKg: raw.adjBwKg ?? raw.adj_bw_kg ?? undefined,
    bmrKcal: raw.bmrKcal ?? raw.bmr_kcal ?? undefined,
    tdeeEstimatedKcal: raw.tdeeEstimatedKcal ?? raw.tdee_estimated_kcal ?? undefined,
    proteinTargetRangeG: raw.proteinTargetRangeG ?? raw.protein_target_range_g,
    fluidTargetRangeL: raw.fluidTargetRangeL ?? raw.fluid_target_range_l,
    oneYearDeltaKg: raw.oneYearDeltaKg ?? raw.one_year_delta_kg ?? undefined,
    yoyoAmplitudeKg: raw.yoyoAmplitudeKg ?? raw.yoyo_amplitude_kg ?? undefined,
    eiBmrRatio: raw.eiBmrRatio ?? raw.ei_bmr_ratio ?? undefined,
  });
}

function normalizeSectionEntries(
  sections: Record<string, z.infer<typeof InboundSectionAiSchema>> | undefined,
  analyzedAt?: string,
  model?: string
): Record<string, SectionAiAnalysisEntry> {
  if (!sections) return {};
  const result: Record<string, SectionAiAnalysisEntry> = {};

  for (const [key, raw] of Object.entries(sections)) {
    const rawMatched = raw.matchedFields ?? raw.matched_fields ?? [];
    const matchedFields = rawMatched
      .map((mf) => {
        const fieldId = (mf.fieldId ?? mf.field_id ?? '').trim();
        if (!fieldId) return null;
        return AiMatchedFieldInsightSchema.parse({
          fieldId,
          originalQuestion: mf.originalQuestion ?? mf.original_question,
          valueSummary: mf.valueSummary ?? mf.value_summary,
          findingAr: mf.findingAr ?? mf.finding_ar,
          findingEn: mf.findingEn ?? mf.finding_en,
          severity: mf.severity ?? 'advisory',
        });
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    result[key] = SectionAiAnalysisEntrySchema.parse({
      sectionId: raw.sectionId || key,
      summaryAr: raw.summaryAr ?? raw.summary_ar,
      summaryEn: raw.summaryEn ?? raw.summary_en,
      riskLevel: raw.riskLevel ?? raw.risk_level,
      pros: normalizeClinicalPoints(raw.pros),
      cons: normalizeClinicalPoints(raw.cons),
      suggestedActions: normalizeClinicalPoints(raw.suggestedActions ?? raw.suggested_actions),
      highlights: raw.highlights ?? [],
      recommendations: raw.recommendations ?? [],
      matchedFields,
      analyzedAt: raw.analyzedAt ?? analyzedAt,
      model: raw.model ?? model,
    });
  }

  return result;
}

async function resolveTargetAssessment(
  payload: z.infer<typeof AssessmentAiWebhookSchema>
): Promise<PatientAssessmentLedgerEntry | null> {
  const assessmentId = payload.assessmentId ?? payload.assessment_id;
  if (assessmentId) {
    const byId = await assessmentLedgerRepository.findById(assessmentId);
    if (byId) return byId;
  }

  const submissionId = payload.submissionId ?? payload.submission_id;
  if (submissionId) {
    const bySubmission = await assessmentLedgerRepository.findById(submissionId);
    if (bySubmission) return bySubmission;
  }

  const formId = payload.formId ?? payload.form_id;
  const patientKey = payload.patientId ?? payload.patient_id ?? payload.patientCode ?? payload.client_code;
  if (patientKey && assessmentLedgerRepository.findLatestByPatientAndForm) {
    const byPatient = await assessmentLedgerRepository.findLatestByPatientAndForm(patientKey, formId);
    if (byPatient) return byPatient;
  }

  const phone = payload.patientPhone ?? payload.phone;
  if (phone && assessmentLedgerRepository.findLatestByPhoneAndForm) {
    const byPhone = await assessmentLedgerRepository.findLatestByPhoneAndForm(phone, formId);
    if (byPhone) return byPhone;
  }

  return null;
}

export async function POST(req: NextRequest) {
  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Cannot read request body' }, { status: 400 });
  }

  const auth = verifyN8nAiWebhookSecret(req.headers, rawBody);
  if (!auth.valid) {
    return NextResponse.json({ error: auth.reason }, { status: auth.httpStatus });
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = AssessmentAiWebhookSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid AI analysis webhook payload', details: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const target = await resolveTargetAssessment(data);
  if (!target) {
    return NextResponse.json(
      { error: 'No matching assessment found for AI analysis attachment' },
      { status: 404 }
    );
  }

  const incomingExecutionId =
    (data.executionId ?? data.execution_id ?? undefined)?.trim() || undefined;
  const existingMeta = (target.sections as Record<string, unknown> | undefined)?.aiAnalysisMeta as
    | { executionId?: string }
    | undefined;
  if (incomingExecutionId && existingMeta?.executionId === incomingExecutionId) {
    return NextResponse.json(
      {
        success: true,
        duplicate: true,
        assessmentId: target.id,
        version: target.version,
        executionId: incomingExecutionId,
      },
      { status: 200 }
    );
  }

  const analyzedAt = data.analyzedAt ?? data.analyzed_at ?? new Date().toISOString();
  let normalizedRecall: Record<string, unknown> | undefined;

  if (data.clinical_analysis) {
    const rawRecallStr =
      typeof data.clinical_analysis === 'string'
        ? data.clinical_analysis
        : JSON.stringify(data.clinical_analysis);
    const sanitized = sanitizeAndParseRecallJson<Record<string, unknown>>(rawRecallStr);
    if (sanitized.ok && sanitized.data) {
      const normalized = normalizeIncomingRecallAnalysis(sanitized.data, target.id);
      if (normalized) {
        normalizedRecall = normalized as unknown as Record<string, unknown>;
      }
    }
  }

  const explicitSections = normalizeSectionEntries(data.sections, analyzedAt, data.model);
  let formSchema = null;
  if (target.formId) {
    try {
      const formDef = await assessmentFormCatalogRepository.findByFormId(target.formId);
      formSchema = formDef?.formSchema ?? null;
    } catch (err) {
      console.warn(
        `[AI Analysis Webhook] Unable to load formSchema for formId=${target.formId} assessmentId=${target.id}:`,
        err
      );
    }
  }

  const { sanitizedSections, defects } = validateSectionAiAgainstFormSchema(
    explicitSections,
    formSchema
  );

  if (defects.length > 0) {
    console.warn(
      `[AI Analysis Webhook] Validation defects detected for assessmentId=${target.id} formId=${target.formId}:`,
      defects
    );
  }

  const summary = data.overallSummary ?? data.overall_summary;
  const rawPriority = summary?.priorityActions ?? summary?.priority_actions;
  const priorityActions = rawPriority
    ? rawPriority.map((item) => item.trim()).filter(Boolean)
    : undefined;
  const clinicalDataQuality = normalizeDataQuality(
    data.clinicalDataQuality ?? data.clinical_data_quality
  );
  const calculatedMetrics = normalizeCalculatedMetrics(
    data.calculatedMetrics ?? data.calculated_metrics
  );

  const aiMeta: AssessmentAiMeta = AssessmentAiMetaSchema.parse({
    googleDocId: data.googleDocId ?? data.google_doc_id ?? undefined,
    googleDocUrl: data.googleDocUrl ?? data.google_doc_url ?? undefined,
    googleDriveJsonId: data.googleDriveJsonId ?? data.google_drive_json_id ?? undefined,
    googleDriveJsonUrl: data.googleDriveJsonUrl ?? data.google_drive_json_url ?? undefined,
    workflowId: data.workflowId ?? data.workflow_id ?? undefined,
    executionId: incomingExecutionId,
    overallSummaryAr: summary?.summaryAr ?? summary?.summary_ar,
    overallSummaryEn: summary?.summaryEn ?? summary?.summary_en,
    clinicalRiskTier: summary?.clinicalRiskTier ?? summary?.clinical_risk_tier,
    priorityActions,
    clinicalDataQuality,
    calculatedMetrics,
    analyzedAt,
    validationDefects: [...defects],
  });

  if (!assessmentLedgerRepository.mergeSectionAiAnalysis) {
    return NextResponse.json(
      { error: 'Repository does not support AI analysis merge' },
      { status: 500 }
    );
  }

  const updated = await assessmentLedgerRepository.mergeSectionAiAnalysis({
    id: target.id,
    executionId: incomingExecutionId,
    sectionAiAnalysis: sanitizedSections,
    aiAnalysisMeta: aiMeta,
    validationDefects: defects,
    foodRecallAnalysis: normalizedRecall,
  });

  await logAudit({
    actor: 'n8n-ai-analysis-webhook',
    actorRole: 'system',
    action: 'INGEST_ASSESSMENT_AI_ANALYSIS',
    targetId: updated.id,
    targetType: 'patient_assessments',
    metadata: {
      formId: updated.formId,
      executionId: incomingExecutionId ?? null,
      sectionsUpdated: Object.keys(sanitizedSections),
      validationDefectsCount: defects.length,
      googleDocUrl: aiMeta.googleDocUrl ?? null,
      workflowId: aiMeta.workflowId ?? null,
    },
  });

  revalidatePath(`${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(updated.id)}`);
  if (updated.patientId) {
    revalidatePath(`/admin/patients/${encodeURIComponent(updated.patientId)}`);
  }

  return NextResponse.json(
    {
      success: true,
      assessmentId: updated.id,
      version: updated.version,
      sectionsUpdated: Object.keys(sanitizedSections),
      validationDefects: defects,
      googleDocUrl: aiMeta.googleDocUrl ?? null,
    },
    { status: 200 }
  );
}
