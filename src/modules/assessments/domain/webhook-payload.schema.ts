import { z } from 'zod';

export const WebhookQuestionSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  value: z.unknown(),
});

export type WebhookQuestion = z.infer<typeof WebhookQuestionSchema>;

export const WebhookPayloadSchema = z.object({
  submissionId: z.string().min(1, 'submissionId is required'),
  formId: z.string().min(1, 'formId is required'),
  formName: z.string().optional(),
  submittedAt: z.string().optional(),
  urlParameters: z.record(z.string(), z.string().optional()).optional().default({}),
  questions: z.array(WebhookQuestionSchema).default([]),
});

export type WebhookPayload = z.infer<typeof WebhookPayloadSchema>;
