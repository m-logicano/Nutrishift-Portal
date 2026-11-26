import { z } from 'zod';

export const WebhookQuestionSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  value: z.unknown(),
});

export type WebhookQuestion = z.infer<typeof WebhookQuestionSchema>;

function normalizeRawWebhookBody(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const obj = raw as Record<string, unknown>;

  // If already top-level flat format:
  if (obj.submissionId && typeof obj.submissionId === 'string') {
    if (Array.isArray(obj.urlParameters)) {
      const paramsObj: Record<string, string> = {};
      for (const p of obj.urlParameters) {
        if (p && typeof p === 'object' && ('name' in p || 'id' in p) && p.value !== undefined && p.value !== null) {
          const key = String((p as { name?: string; id?: string }).name || (p as { id?: string }).id);
          paramsObj[key] = String((p as { value: unknown }).value);
        }
      }
      return { ...obj, urlParameters: paramsObj };
    }
    return obj;
  }

  // If nested under "submission" (standard Fillout webhook format)
  if (obj.submission && typeof obj.submission === 'object') {
    const sub = obj.submission as Record<string, unknown>;
    const paramsObj: Record<string, string> = {};
    if (Array.isArray(sub.urlParameters)) {
      for (const p of sub.urlParameters) {
        if (p && typeof p === 'object' && ('name' in p || 'id' in p) && p.value !== undefined && p.value !== null) {
          const key = String((p as { name?: string; id?: string }).name || (p as { id?: string }).id);
          paramsObj[key] = String((p as { value: unknown }).value);
        }
      }
    } else if (sub.urlParameters && typeof sub.urlParameters === 'object') {
      for (const [k, v] of Object.entries(sub.urlParameters as Record<string, unknown>)) {
        if (v !== undefined && v !== null) {
          paramsObj[k] = String(v);
        }
      }
    }

    return {
      submissionId: String(sub.submissionId || ''),
      formId: String(obj.formId || sub.formId || ''),
      formName: typeof obj.formName === 'string' ? obj.formName : (typeof sub.formName === 'string' ? sub.formName : undefined),
      submittedAt: typeof sub.submissionTime === 'string' ? sub.submissionTime : (typeof sub.submittedAt === 'string' ? sub.submittedAt : undefined),
      urlParameters: paramsObj,
      questions: Array.isArray(sub.questions) ? sub.questions : [],
    };
  }

  return raw;
}

const BaseWebhookPayloadSchema = z.object({
  submissionId: z.string().min(1, 'submissionId is required'),
  formId: z.string().min(1, 'formId is required'),
  formName: z.string().optional(),
  submittedAt: z.string().optional(),
  urlParameters: z.record(z.string(), z.string().optional()).optional().default({}),
  questions: z.array(WebhookQuestionSchema).default([]),
});

export const WebhookPayloadSchema = z.preprocess(
  normalizeRawWebhookBody,
  BaseWebhookPayloadSchema
);

export type WebhookPayload = z.infer<typeof BaseWebhookPayloadSchema>;
