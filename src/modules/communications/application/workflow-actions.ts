import { z } from 'zod';
import { toDirectDownloadUrl } from '@/lib/media/direct-download-url';
import { interpolateTemplateString } from '@/lib/templates/interpolate';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';
import { communicationMessageRepo } from '../infrastructure/communication-message.repo';
import { communicationService } from './communication.service';

const SendWhatsAppInputSchema = z.object({
  recipientPhone: z.string().trim().min(8).describe('Recipient phone or $patientPhone'),
  messageBody: z
    .string()
    .trim()
    .min(1)
    .describe('Message text supporting {{variable}} placeholders'),
  templateName: z.string().trim().optional().describe('Optional approved Meta WhatsApp template name'),
  templateVariables: z
    .record(z.string(), z.string())
    .optional()
    .describe('Template body variables when templateName is set'),
  fileUrl: z
    .string()
    .trim()
    .url()
    .optional()
    .describe('Optional file URL (auto-converted if Google Drive link)'),
  autoConvertDirectDownload: z
    .boolean()
    .default(true)
    .describe('Convert Google Drive share URLs into direct download links'),
  sendAsDocument: z
    .boolean()
    .default(false)
    .describe('Send fileUrl as native PDF document attachment (use only for direct CDN PDFs)'),
  attachmentFilename: z.string().trim().optional().describe('Filename when sendAsDocument is true'),
  dispatchMode: z
    .enum(['outbox', 'sync'])
    .default('outbox')
    .describe('Queue delivery via outbox (recommended) or dispatch immediately'),
  idempotencyKey: z
    .string()
    .trim()
    .optional()
    .describe('Unique key (supports {{appointmentId}}) preventing duplicate sends'),
});

function buildMergedContext(context: {
  readonly initialPayload: Record<string, unknown>;
  readonly variables: Record<string, unknown>;
}): Record<string, unknown> {
  return { ...context.initialPayload, ...context.variables };
}

function interpolateTemplateVariables(
  rawVars: Record<string, string> | undefined,
  vars: Readonly<Record<string, unknown>>
): Record<string, string> | undefined {
  if (!rawVars) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawVars)) {
    out[k] = interpolateTemplateString(v, vars);
  }
  return out;
}

export function registerCommunicationsWorkflowActions(registry: IWorkflowRegistry): void {
  registry.registerAction({
    id: 'communications.send_whatsapp',
    module: 'communications',
    label: 'Send WhatsApp Message',
    description:
      'Sends an automated WhatsApp message with {{variable}} interpolation, optional direct-download link, template support, and DB-backed idempotency.',
    inputSchema: SendWhatsAppInputSchema,
    outputHints: ['$messageId', '$status', '$skippedDuplicate'],
    execute: async (input, context) => {
      try {
        if (input.recipientPhone.startsWith('$')) {
          return {
            success: false,
            error: `Unresolved recipientPhone placeholder "${input.recipientPhone}".`,
          };
        }

        const mergedVars = buildMergedContext(context);
        const resolvedFileUrl = input.fileUrl
          ? input.autoConvertDirectDownload
            ? toDirectDownloadUrl(input.fileUrl)
            : input.fileUrl
          : undefined;

        const varsWithFile = resolvedFileUrl
          ? { ...mergedVars, fileUrl: resolvedFileUrl }
          : mergedVars;

        const renderedBody = interpolateTemplateString(input.messageBody, varsWithFile);
        const renderedTemplateVars = interpolateTemplateVariables(
          input.templateVariables,
          varsWithFile
        );
        const correlationId = input.idempotencyKey
          ? interpolateTemplateString(input.idempotencyKey, varsWithFile)
          : context.instanceId;

        const existing = await communicationMessageRepo.findNonFailedByCorrelationAndDestination(
          context.tenantId,
          correlationId,
          input.recipientPhone
        );
        if (existing) {
          return {
            success: true,
            output: {
              messageId: existing.id,
              status: existing.status,
              skippedDuplicate: true,
            },
          };
        }

        const attachments =
          input.sendAsDocument && resolvedFileUrl
            ? [
                {
                  filename: input.attachmentFilename || 'guide.pdf',
                  mimeType: 'application/pdf',
                  content: '',
                  url: resolvedFileUrl,
                  caption: renderedBody,
                },
              ]
            : undefined;

        const result = await communicationService.sendMessage({
          tenantId: context.tenantId,
          sourceModule: 'workflows',
          correlationId,
          idempotencyKey: correlationId,
          recipientId: String(mergedVars.patientId || input.recipientPhone),
          channel: 'whatsapp',
          destination: input.recipientPhone,
          body: renderedBody,
          templateKey: input.templateName,
          templateVariables: renderedTemplateVars,
          attachments,
          dispatchMode: input.dispatchMode,
        });

        return {
          success: true,
          output: {
            messageId: result.messageId,
            status: result.status,
            skippedDuplicate: false,
          },
        };
      } catch (err) {
        return {
          success: false,
          error: (err as Error).message,
        };
      }
    },
  });
}
