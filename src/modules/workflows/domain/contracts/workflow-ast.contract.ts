import { z } from 'zod';
import { RESOURCE_PROVIDER_KEYS } from '@/config/resources';

/**
 * Supported workflow node types in the DAG.
 */
export const WorkflowNodeTypeSchema = z.enum([
  'trigger',
  'action',
  'condition',
  'delay',
  'wait_for_webhook',
  'transform',
  'resource',
]);
export type WorkflowNodeType = z.infer<typeof WorkflowNodeTypeSchema>;

/**
 * Resource Node Data — binds a centralized library asset or dynamic category query into the DAG.
 */
export const ResourceNodeDataSchema = z.object({
  selectionMode: z.enum(['specific', 'category_query']).default('specific'),
  providerKey: z.enum(RESOURCE_PROVIDER_KEYS).optional(),
  resourceId: z.string().trim().min(1).optional(),
  categorySlug: z.string().trim().min(1).optional(),
  requiredTags: z.array(z.string()).default([]),
  variantSelector: z.string().trim().optional(),
  outputNamespace: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, 'Output namespace must be a valid identifier')
    .default('resource'),
  failIfUnmatched: z.boolean().default(false),
});
export type ResourceNodeData = z.infer<typeof ResourceNodeDataSchema>;

/**
 * Trigger Node Data
 */
export const TriggerNodeDataSchema = z.object({
  event: z.string().min(1),
  filterRule: z.record(z.string(), z.unknown()).optional(), // Optional JSONLogic filter on event payload
});

/**
 * Action Node Data
 */
export const ActionNodeDataSchema = z.object({
  actionId: z.string().min(1), // e.g., 'communications.send_whatsapp'
  params: z.record(z.string(), z.unknown()).default({}), // Dynamic parameter bindings or templates
  retryConfig: z
    .object({
      maxRetries: z.number().int().min(0).max(5).default(3),
      backoffDelayMs: z.number().int().min(100).default(1000),
    })
    .optional(),
});

/**
 * Condition Node Data (Branching)
 */
export const ConditionNodeDataSchema = z.object({
  rule: z.record(z.string(), z.unknown()), // JSON-Logic expression (e.g. { "==": [{ "var": "user.branch" }, "Downtown"] })
  trueLabel: z.string().default('True'),
  falseLabel: z.string().default('False'),
});

/**
 * Delay Node Data
 */
export const DelayNodeDataSchema = z.object({
  delayMs: z.number().int().min(1000), // Delay in milliseconds
  delayReason: z.string().optional(),
});

/**
 * WaitForWebhook Node Data (Refinement U1: includes timeoutHandle)
 */
export const WaitForWebhookNodeDataSchema = z.object({
  webhookSlug: z.string().min(1), // e.g., 'patient-intake-form'
  timeoutSeconds: z.number().int().min(60).max(604800).default(172800), // Default 48h
  correlationField: z.string().default('token'), // Field in webhook payload containing correlation_key
  timeoutHandle: z.string().default('timeout'), // Edge handle for timeout branching
});

/**
 * Transform Node Data
 */
export const TransformNodeDataSchema = z.object({
  transformRule: z.record(z.string(), z.unknown()), // JSON-Logic mapping or value extraction
  outputVariable: z.string().min(1),
});

/**
 * Unified Node Definition Schema
 */
export const WorkflowNodeSchema = z.object({
  id: z.string().min(1),
  type: WorkflowNodeTypeSchema,
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  data: z.union([
    TriggerNodeDataSchema,
    ActionNodeDataSchema,
    ConditionNodeDataSchema,
    DelayNodeDataSchema,
    WaitForWebhookNodeDataSchema,
    TransformNodeDataSchema,
    ResourceNodeDataSchema,
    z.record(z.string(), z.unknown()),
  ]),
});
export type WorkflowNode = z.infer<typeof WorkflowNodeSchema>;

/**
 * Graph Edge Schema
 */
export const WorkflowEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().nullable().optional(), // 'true' | 'false' | 'timeout'
  label: z.string().optional(),
});
export type WorkflowEdge = z.infer<typeof WorkflowEdgeSchema>;

/**
 * Complete Workflow Abstract Syntax Tree (AST) Definition
 */
export const WorkflowAstSchema = z.object({
  nodes: z.array(WorkflowNodeSchema).min(1),
  edges: z.array(WorkflowEdgeSchema),
  metadata: z
    .object({
      author: z.string().optional(),
      aiGenerated: z.boolean().default(false),
      description: z.string().optional(),
    })
    .optional(),
});
export type WorkflowAst = z.infer<typeof WorkflowAstSchema>;
