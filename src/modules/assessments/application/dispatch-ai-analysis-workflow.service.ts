import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type {
  AssessmentPrefillVitals,
  AssessmentType,
  AssessmentVitals,
  ClinicalFlags,
  FormAnalysisConfig,
  InternalFormSection,
  RawUnmappedQuestion,
} from '../domain/assessment.types';
import { assessmentFormCatalogRepository } from '../infrastructure/repositories/assessment-form-catalog.repo';

/**
 * Overlays measured appointment vitals onto an assessment's vitals object for AI analysis
 * without mutating the patient's originally submitted self-reported record.
 */
export function buildEffectiveVitalsForAi(
  submittedVitals: Partial<AssessmentVitals>,
  measuredPrefill?: AssessmentPrefillVitals | null
): Partial<AssessmentVitals> {
  if (!measuredPrefill) {
    return submittedVitals;
  }
  const normalizedGender =
    measuredPrefill.gender === 'Male' || measuredPrefill.gender === 'Female'
      ? measuredPrefill.gender
      : undefined;
  return {
    ...submittedVitals,
    weightKg: measuredPrefill.weightKg ?? submittedVitals.weightKg ?? null,
    heightCm: measuredPrefill.heightCm ?? submittedVitals.heightCm ?? null,
    bmi: measuredPrefill.bmi ?? submittedVitals.bmi ?? null,
    age: measuredPrefill.age ?? submittedVitals.age ?? null,
    gender: normalizedGender ?? submittedVitals.gender ?? null,
  };
}

export interface DispatchAiAnalysisWorkflowInput {
  readonly assessmentId: string;
  readonly externalSubmissionId: string;
  readonly formId: string;
  readonly assessmentType: AssessmentType;
  readonly patientId: string | null;
  readonly patientName: string | null;
  readonly patientPhone: string | null;
  readonly patientEmail: string | null;
  readonly submittedAt: string;
  readonly vitals: Partial<AssessmentVitals>;
  readonly clinicalFlags: ClinicalFlags;
  readonly sections: Record<string, unknown>;
  readonly rawUnmappedQuestions: readonly RawUnmappedQuestion[];
}

function resolveTargetWebhookUrl(analysisConfig: FormAnalysisConfig): string | null {
  const explicitUrl = analysisConfig.webhookUrl?.trim();
  if (explicitUrl) {
    return explicitUrl;
  }

  const webhookPath = analysisConfig.webhookPath?.trim();
  if (!webhookPath) {
    return null;
  }

  const baseUrl =
    process.env.N8N_WEBHOOK_BASE_URL?.trim() || ASSESSMENT_CONFIG.aiWebhook.n8nBaseUrlFallback;
  return `${baseUrl.replace(/\/+$/, '')}/${webhookPath.replace(/^\/+/, '')}`;
}

/**
 * Triggers the external n8n AI-Analysis workflow asynchronously after ledger ingestion.
 * Resolves target routing and section guidance strictly from DB `formSchema.analysisConfig`.
 * Never throws or blocks ingestion SLA, while logging missing config loudly.
 */
export async function dispatchAiAnalysisWorkflow(
  input: DispatchAiAnalysisWorkflowInput
): Promise<{ dispatched: boolean; targetUrl?: string; reason?: string }> {
  let analysisConfig: FormAnalysisConfig | undefined;
  let schemaSections: readonly InternalFormSection[] = [];

  try {
    const formDef = await assessmentFormCatalogRepository.findByFormId(input.formId);
    analysisConfig = formDef?.formSchema?.analysisConfig;
    schemaSections = formDef?.formSchema?.sections ?? [];
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      `[AI Workflow Trigger] Failed loading formSchema for formId=${input.formId} assessmentId=${input.assessmentId}:`,
      err
    );
    return {
      dispatched: false,
      reason: `Failed loading formSchema.analysisConfig: ${message}`,
    };
  }

  if (!analysisConfig) {
    const reason = `Missing formSchema.analysisConfig for formId=${input.formId}`;
    console.error(`[AI Workflow Trigger] ${reason} assessmentId=${input.assessmentId}`);
    return { dispatched: false, reason };
  }

  const targetUrl = resolveTargetWebhookUrl(analysisConfig);
  if (!targetUrl) {
    const reason = `Missing webhookUrl/webhookPath in formSchema.analysisConfig for formId=${input.formId}`;
    console.error(`[AI Workflow Trigger] ${reason} assessmentId=${input.assessmentId}`);
    return { dispatched: false, reason };
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    ASSESSMENT_CONFIG.aiWebhook.outboundTimeoutMs
  );

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
    if (secret) {
      headers[ASSESSMENT_CONFIG.aiWebhook.secretHeader] = secret;
    }

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        assessmentId: input.assessmentId,
        submissionId: input.externalSubmissionId,
        formId: input.formId,
        assessmentType: input.assessmentType,
        patientId: input.patientId,
        client_code: input.patientId,
        patientName: input.patientName,
        name: input.patientName,
        patientPhone: input.patientPhone,
        phone: input.patientPhone,
        patientEmail: input.patientEmail,
        email: input.patientEmail,
        submittedAt: input.submittedAt,
        date: input.submittedAt.slice(0, 10),
        vitals: input.vitals,
        clinicalFlags: input.clinicalFlags,
        sections: input.sections,
        rawUnmappedQuestions: input.rawUnmappedQuestions,
        analysisConfig,
        formSchemaSections: schemaSections,
        ngrokBaseUrl: process.env.LOCAL_NGROK_URL?.trim() || undefined,
      }),
    });

    if (!res.ok) {
      console.warn(
        `[AI Workflow Trigger] Non-OK response (${res.status}) from ${targetUrl} for ${input.assessmentId}`
      );
      return { dispatched: false, targetUrl, reason: `HTTP ${res.status}` };
    }

    return { dispatched: true, targetUrl };
  } catch (err) {
    console.warn(`[AI Workflow Trigger] Failed calling ${targetUrl} for ${input.assessmentId}:`, err);
    return {
      dispatched: false,
      targetUrl,
      reason: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}
