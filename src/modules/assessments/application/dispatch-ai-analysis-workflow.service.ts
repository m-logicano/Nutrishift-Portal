import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type {
  AssessmentType,
  AssessmentVitals,
  ClinicalFlags,
  RawUnmappedQuestion,
} from '../domain/assessment.types';
import { assessmentFormCatalogRepository } from '../infrastructure/repositories/assessment-form-catalog.repo';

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

function resolveTargetWebhookUrl(
  formId: string,
  assessmentType: AssessmentType
): string | null {
  if (assessmentType === 'food_recall' || formId.toLowerCase().includes('recall')) {
    const recallUrl = process.env.N8N_FOOD_RECALL_WEBHOOK_URL?.trim();
    return recallUrl ? recallUrl : null;
  }
  if (formId === ASSESSMENT_CONFIG.primaryFormId || assessmentType === 'intake') {
    const intakeUrl = process.env.N8N_PRIMARY_INTAKE_WEBHOOK_URL?.trim();
    return intakeUrl ? intakeUrl : null;
  }
  return null;
}

/**
 * Triggers the external n8n AI-Analysis workflow asynchronously after ledger ingestion.
 * Never throws or blocks ingestion SLA if n8n is unreachable or unconfigured.
 */
export async function dispatchAiAnalysisWorkflow(
  input: DispatchAiAnalysisWorkflowInput
): Promise<{ dispatched: boolean; targetUrl?: string; reason?: string }> {
  const targetUrl = resolveTargetWebhookUrl(input.formId, input.assessmentType);
  if (!targetUrl) {
    return { dispatched: false, reason: 'No n8n AI webhook URL configured for form type' };
  }

  let schemaSections: unknown[] = [];
  try {
    const formDef = await assessmentFormCatalogRepository.findByFormId(input.formId);
    schemaSections = formDef?.formSchema?.sections ?? [];
  } catch {
    schemaSections = [];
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
