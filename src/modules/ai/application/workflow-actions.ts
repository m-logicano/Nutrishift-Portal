import { z } from 'zod';
import { AI_CONFIG, type AICapability } from '@/config/ai';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';
import { buildJsonSchemaFromWorkflowDescriptors } from '../domain/json-schema-validator';
import { resolveTemplateString } from '../domain/mapping-evaluator';
import type { MediaAttachmentInput } from '../structured-extractor.types';
import { aiGatewayService, type AIGatewayService } from './ai-gateway.service';

export interface AIWorkflowBindings {
  readonly loadDocumentAttachment?: (
    documentId: string,
    tenantId: string
  ) => Promise<MediaAttachmentInput>;
  readonly gateway?: Pick<AIGatewayService, 'executeText' | 'executeStructured'>;
}

const WorkflowOutputFieldDescriptorSchema = z.object({
  key: z.string().trim().min(1),
  label: z.string().optional(),
  type: z.enum(['number', 'string', 'boolean', 'string_array']),
  required: z.boolean().optional(),
  description: z.string().optional(),
});

const GenerateTextInputSchema = z.object({
  promptTemplate: z.string().trim().min(1),
  profileKey: z.string().trim().min(1).optional(),
  accountId: z.string().trim().min(1).optional(),
  systemPromptOverride: z.string().trim().optional(),
  temperature: z.number().min(0).max(2).optional(),
  outputKey: z.string().trim().min(1).default('aiGeneratedText'),
});

const ExtractStructuredJsonInputSchema = z.object({
  profileKey: z.string().trim().min(1).optional(),
  accountId: z.string().trim().min(1).optional(),
  textInput: z.string().optional(),
  documentIds: z.array(z.string().trim().min(1)).optional(),
  jsonSchema: z.record(z.string(), z.unknown()).optional(),
  outputFields: z.array(WorkflowOutputFieldDescriptorSchema).optional(),
  outputKey: z.string().trim().min(1).default('aiExtracted'),
});

const ClassifyAndRouteInputSchema = z.object({
  inputText: z.string().trim().min(1),
  categories: z.array(z.string().trim().min(1)).min(2),
  criteria: z.string().optional(),
  profileKey: z.string().trim().min(1).optional(),
  accountId: z.string().trim().min(1).optional(),
  outputKey: z.string().trim().min(1).default('aiClassification'),
});

function mergeWorkflowContextVariables(context: {
  readonly initialPayload: Record<string, unknown>;
  readonly variables: Record<string, unknown>;
}): Record<string, unknown> {
  return { ...context.initialPayload, ...context.variables };
}

function interpolateTemplate(raw: string, vars: Readonly<Record<string, unknown>>): string {
  const resolved = resolveTemplateString(raw, vars);
  if (typeof resolved === 'string') return resolved;
  if (resolved === undefined || resolved === null) return raw;
  return JSON.stringify(resolved);
}

/**
 * Registers AI Platform action handlers and domain triggers into the Workflow Registry.
 * Strictly imports only `workflow-registry.contract` per Dependency Cruiser isolation rules.
 */
export function registerAiWorkflowActions(
  registry: IWorkflowRegistry,
  bindings?: AIWorkflowBindings
): void {
  const gateway = bindings?.gateway ?? aiGatewayService;

  registry.registerTrigger({
    event: AI_CONFIG.workflowDomainEvents.rateLimited,
    module: 'ai',
    label: 'AI Account Rate Limited (429)',
    description: 'Fires immediately when an AI account enters HTTP 429 cooldown.',
    payloadSchema: z.object({
      accountId: z.string(),
      accountName: z.string(),
      providerKey: z.string(),
      modelName: z.string(),
      profileKey: z.string(),
      cooldownUntil: z.string(),
      fallbackTriggered: z.boolean(),
    }),
  });

  registry.registerTrigger({
    event: AI_CONFIG.workflowDomainEvents.healthDegraded,
    module: 'ai',
    label: 'AI Account Health Degraded / Failing',
    description: 'Fires when credential verification or upstream auth fails for an AI account.',
    payloadSchema: z.object({
      accountId: z.string(),
      accountName: z.string(),
      providerKey: z.string(),
      healthStatus: z.enum(['degraded', 'failing']),
      errorMessage: z.string(),
    }),
  });

  registry.registerTrigger({
    event: AI_CONFIG.workflowDomainEvents.quotaThresholdReached,
    module: 'ai',
    label: 'AI Quota Alert Threshold Reached',
    description: 'Fires when daily or monthly token usage crosses configured alert percentages (e.g. 80%, 100%).',
    payloadSchema: z.object({
      accountId: z.string(),
      period: z.enum(['day', 'month']),
      thresholdPct: z.number(),
      usedTokens: z.number(),
      limitTokens: z.number(),
      percentUsed: z.number(),
    }),
  });

  registry.registerTrigger({
    event: AI_CONFIG.workflowDomainEvents.executionFailed,
    module: 'ai',
    label: 'AI Profile Execution Exhausted',
    description: 'Fires when every route and fallback account in an AI routing profile fails.',
    payloadSchema: z.object({
      profileKey: z.string(),
      errorMessage: z.string(),
      attemptedRoutes: z.number(),
    }),
  });

  registry.registerAction({
    id: 'ai.generate_text',
    module: 'ai',
    label: 'Generate Text (AI Gateway)',
    description: 'Generates text via dynamic multi-provider AI routing with {{variable}} template interpolation.',
    inputSchema: GenerateTextInputSchema,
    outputHints: ['$aiGeneratedText (or custom outputKey)', '$aiModel', '$aiProviderKey', '$aiAccountId'],
    execute: async (input, context) => {
      try {
        const vars = mergeWorkflowContextVariables(context);
        const prompt = interpolateTemplate(input.promptTemplate, vars);
        const res = await gateway.executeText({
          tenantId: context.tenantId,
          profileKey: input.profileKey ?? AI_CONFIG.profileKeys.workflowDefaultText,
          accountIdOverride: input.accountId,
          systemPromptOverride: input.systemPromptOverride,
          temperatureOverride: input.temperature,
          requiredCapabilities: ['text_completion'],
          messages: [{ role: 'user', content: prompt }],
        });

        return {
          success: true,
          output: {
            [input.outputKey]: res.data,
            aiModel: res.modelName,
            aiProviderKey: res.providerKey,
            aiAccountId: res.accountId,
            aiUsage: res.usage,
          },
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : String(err) };
      }
    },
  });

  registry.registerAction({
    id: 'ai.extract_structured_json',
    module: 'ai',
    label: 'Extract Structured JSON (AI Gateway)',
    description: 'Extracts typed JSON validated against a JSON Schema or field list from text or stored attachments.',
    inputSchema: ExtractStructuredJsonInputSchema,
    outputHints: ['$aiExtracted.<field> (or custom outputKey)', '$aiModel', '$aiProviderKey'],
    execute: async (input, context) => {
      try {
        const vars = mergeWorkflowContextVariables(context);
        const hasDocs = Boolean(input.documentIds && input.documentIds.length > 0);
        const hasText = Boolean(input.textInput && input.textInput.trim().length > 0);
        if (!hasDocs && !hasText) {
          return { success: false, error: 'Either textInput or documentIds is required.' };
        }

        const resolvedSchema =
          input.jsonSchema ??
          (input.outputFields?.length
            ? buildJsonSchemaFromWorkflowDescriptors(input.outputFields)
            : null);
        if (!resolvedSchema) {
          return { success: false, error: 'Either jsonSchema or outputFields is required.' };
        }

        const attachments: MediaAttachmentInput[] = [];
        if (hasDocs) {
          if (!bindings?.loadDocumentAttachment) {
            return { success: false, error: 'Document attachment loader binding is not initialized.' };
          }
          for (const docId of input.documentIds ?? []) {
            attachments.push(await bindings.loadDocumentAttachment(docId, context.tenantId));
          }
        }

        const caps: AICapability[] = ['structured_json'];
        if (attachments.some((a) => a.mimeType === 'application/pdf')) caps.push('pdf');
        if (attachments.some((a) => a.mimeType.startsWith('image/'))) caps.push('vision');

        const textPrompt = hasText
          ? interpolateTemplate(input.textInput ?? '', vars)
          : 'Extract structured JSON fields from the attached document.';

        const res = await gateway.executeStructured({
          tenantId: context.tenantId,
          profileKey: input.profileKey ?? AI_CONFIG.profileKeys.workflowStructuredExtraction,
          accountIdOverride: input.accountId,
          requiredCapabilities: caps,
          messages: [
            {
              role: 'user',
              content: textPrompt,
              parts: attachments.map((att) => ({
                type: 'attachment' as const,
                mimeType: att.mimeType,
                base64Data: att.fileBuffer.toString('base64'),
              })),
            },
          ],
          outputSpec: {
            kind: 'json_schema',
            jsonSchema: resolvedSchema,
            fieldDescriptors: input.outputFields,
          },
        });

        return {
          success: true,
          output: {
            [input.outputKey]: res.data,
            aiModel: res.modelName,
            aiProviderKey: res.providerKey,
            aiUsage: res.usage,
          },
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : String(err) };
      }
    },
  });

  registry.registerAction({
    id: 'ai.classify_and_route',
    module: 'ai',
    label: 'Classify & Route Intent (AI Gateway)',
    description: 'Classifies workflow text into predefined categories for deterministic Condition branching.',
    inputSchema: ClassifyAndRouteInputSchema,
    outputHints: ['$aiCategory', '$aiConfidence', '$aiClassification.rationale'],
    execute: async (input, context) => {
      try {
        const vars = mergeWorkflowContextVariables(context);
        const text = interpolateTemplate(input.inputText, vars);
        const categoryValues = input.categories as [string, ...string[]];
        const outputSchema = z.object({
          category: z.enum(categoryValues),
          confidence: z.number().min(0).max(1),
          rationale: z.string(),
        });

        const prompt = [
          `Classify the text into strictly one of these categories: ${input.categories.join(', ')}.`,
          input.criteria ? `Criteria: ${input.criteria}` : null,
          `Input:\n${text}`,
        ]
          .filter(Boolean)
          .join('\n\n');

        const res = await gateway.executeStructured({
          tenantId: context.tenantId,
          profileKey: input.profileKey ?? AI_CONFIG.profileKeys.workflowStructuredExtraction,
          accountIdOverride: input.accountId,
          requiredCapabilities: ['structured_json'],
          messages: [{ role: 'user', content: prompt }],
          outputSpec: { kind: 'zod', schema: outputSchema },
        });

        return {
          success: true,
          output: {
            [input.outputKey]: res.data,
            aiCategory: res.data.category,
            aiConfidence: res.data.confidence,
            aiModel: res.modelName,
            aiProviderKey: res.providerKey,
          },
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : String(err) };
      }
    },
  });
}
