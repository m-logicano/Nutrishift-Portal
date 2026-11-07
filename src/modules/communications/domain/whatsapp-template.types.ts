import { z } from 'zod';

export const WhatsAppTemplateStatusSchema = z.enum([
  'APPROVED',
  'PENDING',
  'REJECTED',
  'PAUSED',
  'DISABLED',
]);
export type WhatsAppTemplateStatus = z.infer<typeof WhatsAppTemplateStatusSchema>;

export const WhatsAppTemplateCategorySchema = z.enum([
  'MARKETING',
  'UTILITY',
  'AUTHENTICATION',
]);
export type WhatsAppTemplateCategory = z.infer<typeof WhatsAppTemplateCategorySchema>;

export const TemplateComponentTypeSchema = z.enum([
  'HEADER',
  'BODY',
  'FOOTER',
  'BUTTONS',
]);
export type TemplateComponentType = z.infer<typeof TemplateComponentTypeSchema>;

export const TemplateButtonSchema = z.object({
  type: z.enum(['QUICK_REPLY', 'URL', 'PHONE_NUMBER']),
  text: z.string(),
  url: z.string().optional(),
  phone_number: z.string().optional(),
});
export type TemplateButton = z.infer<typeof TemplateButtonSchema>;

export const TemplateComponentSchema = z.object({
  type: TemplateComponentTypeSchema,
  format: z.enum(['TEXT', 'IMAGE', 'DOCUMENT', 'VIDEO', 'LOCATION']).optional(),
  text: z.string().optional(),
  buttons: z.array(TemplateButtonSchema).optional(),
  example: z.record(z.string(), z.unknown()).optional(),
});
export type TemplateComponent = z.infer<typeof TemplateComponentSchema>;

export const WhatsAppHsmTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: WhatsAppTemplateStatusSchema,
  category: WhatsAppTemplateCategorySchema,
  language: z.string(),
  components: z.array(TemplateComponentSchema),
  bodyText: z.string().default(''),
  extractedVariables: z.array(z.string()).default([]),
});
export type WhatsAppHsmTemplate = z.infer<typeof WhatsAppHsmTemplateSchema>;

export const MetaTemplateApiItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  category: z.string(),
  language: z.string(),
  components: z.array(TemplateComponentSchema).optional().default([]),
});

export const MetaTemplateApiResponseSchema = z.object({
  data: z.array(MetaTemplateApiItemSchema),
  paging: z.record(z.string(), z.unknown()).optional(),
});
export type MetaTemplateApiResponse = z.infer<typeof MetaTemplateApiResponseSchema>;

/**
 * Extracts {{1}}, {{2}} positional variable keys from template text.
 */
export function extractTemplateVariableKeys(text?: string): string[] {
  if (!text) return [];
  const matches = text.match(/\{\{(\d+)\}\}/g);
  if (!matches) return [];

  const unique = Array.from(new Set(matches.map((m) => m.replace(/[\{\}]/g, '').trim())));
  return unique.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
}
