import { z } from 'zod';
import { TEMPLATE_CHANNELS } from '@/config/resources';
import { toDirectDownloadUrl } from '@/lib/media/direct-download-url';
import { interpolateTemplateString } from '@/lib/templates/interpolate';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';
import { communicationMessageRepo } from '../infrastructure/communication-message.repo';
import { communicationService } from './communication.service';
import { patientDispatchService } from './patient-dispatch.service';
import { messageTemplateService } from './templates/message-template.service';
import { resolveRecipientLocale } from './templates/recipient-locale.resolver';

const SendPatientMessageInputSchema = z.object({
  patientId: z.string().trim().min(1).describe('Patient ID or $patientId'),
  channel: z
    .enum(TEMPLATE_CHANNELS)
    .default('whatsapp')
    .describe('Target channel: whatsapp, email, sms, telegram, or in_app'),
  subject: z.string().trim().optional().describe('Optional subject for email or in_app notifications'),
  messageBody: z
    .string()
    .trim()
    .optional()
    .describe('Message text supporting {{variable}} placeholders (defaults to connected resource suggestedMessage)'),
  templateKeyOrId: z
    .string()
    .trim()
    .optional()
    .describe('Optional Unified Message Template key, slug, or ID to render centrally'),
  connectedResourceNamespace: z
    .string()
    .trim()
    .optional()
    .describe('Upstream ResourceNode outputNamespace (e.g. guide) to bind automatically'),
  grantEntitlement: z
    .boolean()
    .default(false)
    .describe('When connected resource is a digital_product, also grant entitlement on Customer'),
  sendAsDocument: z
    .boolean()
    .default(false)
    .describe('Send resolved resource URL as a PDF attachment (direct CDN PDFs only)'),
  dispatchMode: z
    .enum(['outbox', 'sync'])
    .default('outbox')
    .describe('Queue delivery via outbox (recommended) or dispatch immediately'),
  idempotencyKey: z
    .string()
    .trim()
    .optional()
    .describe('Unique key preventing duplicate sends'),
});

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

  registry.registerAction({
    id: 'communications.send_message',
    module: 'communications',
    label: 'Send Patient Message (Multi-Channel)',
    description:
      'Sends a message over WhatsApp, Email, SMS, Telegram, or Portal In-App notification, optionally bound directly to an upstream ResourceNode.',
    inputSchema: SendPatientMessageInputSchema,
    outputHints: ['$messageId', '$status', '$entitlementGranted'],
    execute: async (input, context) => {
      try {
        if (input.patientId.startsWith('$')) {
          return {
            success: false,
            error: `Unresolved patientId placeholder "${input.patientId}".`,
          };
        }

        const mergedVars = buildMergedContext(context);
        const connected = input.connectedResourceNamespace
          ? (mergedVars[input.connectedResourceNamespace] as
              | {
                  matched?: boolean;
                  ref?: { providerKey: string; resourceId: string };
                  title?: string;
                  url?: string | null;
                  directDownloadUrl?: string | null;
                  suggestedSubject?: string | null;
                  suggestedMessage?: string | null;
                  matchedVariantKey?: string | null;
                  variantMatched?: boolean;
                  deliveryMode?: 'direct_download' | 'inline_link' | 'document_attachment';
                  entitlementAvailable?: boolean;
                  attachmentFilename?: string | null;
                }
              | undefined)
          : undefined;

        const locale = resolveRecipientLocale({
          explicitLocale: typeof mergedVars.locale === 'string' ? mergedVars.locale : undefined,
        });
        const renderedFromTemplate = input.templateKeyOrId
          ? await messageTemplateService.renderByIdOrSlug({
              tenantId: context.tenantId,
              idOrSlug: input.templateKeyOrId,
              channel: input.channel,
              locale,
              variables: mergedVars,
            })
          : null;

        const rawBody =
          renderedFromTemplate?.body ||
          (input.messageBody && input.messageBody.trim().length > 0
            ? input.messageBody
            : connected?.suggestedMessage || '');
        if (!rawBody) {
          return {
            success: false,
            error: 'No templateKeyOrId, messageBody, or connected resource suggestedMessage available.',
          };
        }

        const renderedBody = renderedFromTemplate
          ? renderedFromTemplate.body
          : interpolateTemplateString(rawBody, mergedVars);
        const renderedSubject = renderedFromTemplate
          ? renderedFromTemplate.subject || null
          : input.subject
            ? interpolateTemplateString(input.subject, mergedVars)
            : connected?.suggestedSubject ?? null;

        const resolvedResource =
          connected?.matched && connected.ref
            ? {
                ref: connected.ref as {
                  providerKey: 'registered_asset' | 'assessment_form' | 'digital_product' | 'dynamic_link' | 'message_template';
                  resourceId: string;
                },
                title: connected.title ?? '',
                url: connected.url ?? null,
                directDownloadUrl: connected.directDownloadUrl ?? null,
                suggestedSubject: connected.suggestedSubject ?? null,
                suggestedMessage: connected.suggestedMessage ?? null,
                matchedVariantKey: connected.matchedVariantKey ?? null,
                variantMatched: Boolean(connected.variantMatched),
                deliveryMode: connected.deliveryMode ?? 'inline_link',
                entitlementAvailable: Boolean(connected.entitlementAvailable),
                attachmentFilename: connected.attachmentFilename ?? null,
                metadata: {},
              }
            : null;

        const correlationId = input.idempotencyKey
          ? interpolateTemplateString(input.idempotencyKey, mergedVars)
          : context.instanceId;

        const result = await patientDispatchService.sendToPatient({
          tenantId: context.tenantId,
          patientId: input.patientId,
          customerId: mergedVars.customerId ? String(mergedVars.customerId) : null,
          channel: input.channel,
          subject: renderedSubject,
          body: renderedBody,
          auditBody: renderedFromTemplate?.auditBody ?? null,
          sourceTemplateId: renderedFromTemplate?.sourceTemplateId ?? null,
          sourceTemplateKey: renderedFromTemplate?.sourceTemplateKey ?? null,
          sourceTemplateVersion: renderedFromTemplate?.sourceTemplateVersion ?? null,
          metaHsm: renderedFromTemplate?.metaHsm ?? null,
          resolvedResource,
          grantEntitlement: input.grantEntitlement,
          sendAsDocument: input.sendAsDocument,
          sourceModule: 'workflows',
          correlationId,
          idempotencyKey: correlationId,
          workflowInstanceId: context.instanceId,
          dispatchMode: input.dispatchMode,
          locale: mergedVars.locale === 'en' ? 'en' : 'ar',
        });

        return {
          success: true,
          output: {
            messageId: result.messageId,
            status: result.status,
            channel: result.channel,
            entitlementGranted: result.entitlementGranted,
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
