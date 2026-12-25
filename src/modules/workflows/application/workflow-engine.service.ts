import {
  workflowInstanceRepo,
  WorkflowInstanceRepository,
} from '../infrastructure/repos/workflow-instance.repo';
import {
  workflowDefinitionRepo,
  WorkflowDefinitionRepository,
} from '../infrastructure/repos/workflow-definition.repo';
import {
  workflowStepLogRepo,
  WorkflowStepLogRepository,
} from '../infrastructure/repos/workflow-step-log.repo';
import {
  workflowWebhookRepo,
  WorkflowWebhookRepository,
} from '../infrastructure/repos/workflow-webhook.repo';
import { workflowRegistry, WorkflowRegistryService } from './workflow-registry.service';
import { evaluateConditionRule } from '../domain/condition-evaluator';
import { validateWorkflowAst } from '../domain/ast-validator';
import {
  WORKFLOW_DOMAIN_EVENTS,
  WORKFLOW_STATUSES,
  WORKFLOW_STEP_STATUSES,
  WorkflowStatus,
} from '@/config/workflows';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { workflowQueue } from '@/lib/queue/client';
import { resourceCatalogService } from '@/modules/resources/application/resource-catalog.service';
import {
  IWorkflowEngineService,
  WorkflowInstanceSummary,
} from '../domain/contracts/workflow-engine.contract';
import {
  ResourceNodeDataSchema,
  WorkflowAst,
  WorkflowNode,
} from '../domain/contracts/workflow-ast.contract';
import { formatMariaDbDateTime } from '@/server/db/schema';

export class WorkflowEngineService implements IWorkflowEngineService {
  constructor(
    private readonly instanceRepo: WorkflowInstanceRepository = workflowInstanceRepo,
    private readonly definitionRepo: WorkflowDefinitionRepository = workflowDefinitionRepo,
    private readonly stepLogRepo: WorkflowStepLogRepository = workflowStepLogRepo,
    private readonly webhookRepo: WorkflowWebhookRepository = workflowWebhookRepo,
    private readonly registry: WorkflowRegistryService = workflowRegistry
  ) {}

  async dispatchTriggerEvent(params: {
    tenantId: string;
    event: string;
    payload: Record<string, unknown>;
  }): Promise<{ instanceIds: string[] }> {
    const definitions = await this.definitionRepo.listByTrigger(params.tenantId, params.event);
    const instanceIds: string[] = [];

    for (const def of definitions) {
      const instance = await this.instanceRepo.create({
        workflowId: def.id,
        tenantId: params.tenantId,
        triggerEvent: params.event,
        initialPayload: params.payload,
        initialContext: { ...params.payload },
        status: WORKFLOW_STATUSES.RUNNING,
      });

      instanceIds.push(instance.id);

      // Start execution from root trigger node
      await this.runWorkflowExecution(instance.id, def.ast_definition);
    }

    return { instanceIds };
  }

  async runWorkflowExecution(
    instanceId: string,
    astOverride?: WorkflowAst,
    startFromNodeId?: string
  ): Promise<void> {
    const instance = await this.instanceRepo.getById(instanceId);
    if (!instance) {
      throw new Error(`Instance ${instanceId} not found`);
    }

    const definition = await this.definitionRepo.getById(instance.workflow_id, instance.tenant_id);
    const ast = astOverride || definition?.ast_definition;
    if (!ast) {
      throw new Error(`AST definition not found for workflow ${instance.workflow_id}`);
    }

    const nodesMap = new Map<string, WorkflowNode>(ast.nodes.map((n) => [n.id, n]));
    const context = { ...instance.current_context };
    const stepHistory: Array<{ nodeId: string; output: Record<string, unknown> }> = [];

    // Determine entry nodes
    let currentNodes: string[] = [];
    if (startFromNodeId) {
      currentNodes = [startFromNodeId];
    } else {
      const triggerNodes = ast.nodes.filter((n) => n.type === 'trigger');
      currentNodes = triggerNodes.map((n) => n.id);
    }

    await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
      status: WORKFLOW_STATUSES.RUNNING,
    });

    try {
      while (currentNodes.length > 0) {
        const nodeId = currentNodes.shift()!;
        const node = nodesMap.get(nodeId);
        if (!node) continue;

        await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
          currentNodeId: nodeId,
        });

        const startTime = Date.now();

        // 1. Handle Trigger Node
        if (node.type === 'trigger') {
          await this.stepLogRepo.create({
            instanceId,
            nodeId,
            nodeType: node.type,
            status: WORKFLOW_STEP_STATUSES.COMPLETED,
            inputData: instance.initial_payload,
            outputData: instance.initial_payload,
            durationMs: Date.now() - startTime,
          });

          // Enqueue downstream targets
          const outgoingEdges = ast.edges.filter((e) => e.source === nodeId);
          currentNodes.push(...outgoingEdges.map((e) => e.target));
          continue;
        }

        // 2. Handle Action Node
        if (node.type === 'action') {
          const actionData = node.data as {
            actionId: string;
            params: Record<string, unknown>;
          };
          const actionContract = this.registry.getAction(actionData.actionId);

          if (!actionContract) {
            const err = `Action '${actionData.actionId}' is not registered in WorkflowRegistry`;
            await this.stepLogRepo.create({
              instanceId,
              nodeId,
              nodeType: node.type,
              actionId: actionData.actionId,
              status: WORKFLOW_STEP_STATUSES.FAILED,
              inputData: actionData.params,
              errorDetails: err,
              durationMs: Date.now() - startTime,
            });

            await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
              status: WORKFLOW_STATUSES.FAILED,
              errorMessage: err,
            });
            return;
          }

          // Evaluate param variables recursively ($var and nested $var.nested dot-paths)
          const rawParams = resolveWorkflowActionValue(actionData.params || {}, {
            ...instance.initial_payload,
            ...context,
          }) as Record<string, unknown>;

          // Validate against Zod inputSchema so defaults apply and bad params fail loud
          const validatedParams = actionContract.inputSchema.safeParse(rawParams);
          if (!validatedParams.success) {
            const paramErr = `Invalid parameters for action '${actionData.actionId}': ${validatedParams.error.issues
              .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
              .join('; ')}`;
            await this.stepLogRepo.create({
              instanceId,
              nodeId,
              nodeType: node.type,
              actionId: actionData.actionId,
              status: WORKFLOW_STEP_STATUSES.FAILED,
              inputData: rawParams,
              errorDetails: paramErr,
              durationMs: Date.now() - startTime,
            });
            await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
              status: WORKFLOW_STATUSES.FAILED,
              errorMessage: paramErr,
            });
            return;
          }

          const resolvedParams = validatedParams.data as Record<string, unknown>;

          // Execute Action
          const actionResult = await actionContract.execute(resolvedParams, {
            instanceId,
            workflowId: instance.workflow_id,
            tenantId: instance.tenant_id,
            triggerEvent: instance.trigger_event,
            initialPayload: instance.initial_payload,
            variables: context,
            stepHistory: [...stepHistory],
          });

          if (!actionResult.success) {
            await this.stepLogRepo.create({
              instanceId,
              nodeId,
              nodeType: node.type,
              actionId: actionData.actionId,
              status: WORKFLOW_STEP_STATUSES.FAILED,
              inputData: resolvedParams,
              errorDetails: actionResult.error || 'Action failed',
              durationMs: Date.now() - startTime,
            });

            await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
              status: WORKFLOW_STATUSES.FAILED,
              errorMessage: actionResult.error || 'Action execution failed',
            });
            return;
          }

          // Merge output into context & step history
          if (actionResult.output) {
            Object.assign(context, actionResult.output);
            stepHistory.push({ nodeId, output: actionResult.output });
          }

          await this.stepLogRepo.create({
            instanceId,
            nodeId,
            nodeType: node.type,
            actionId: actionData.actionId,
            status: WORKFLOW_STEP_STATUSES.COMPLETED,
            inputData: resolvedParams,
            outputData: actionResult.output || null,
            durationMs: Date.now() - startTime,
          });

          await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
            currentContext: context,
          });

          const outgoingEdges = ast.edges.filter((e) => e.source === nodeId);
          currentNodes.push(...outgoingEdges.map((e) => e.target));
          continue;
        }

        // 3. Handle Condition Node
        if (node.type === 'condition') {
          const conditionData = node.data as { rule: Record<string, unknown> };
          const evalResult = Boolean(evaluateConditionRule(conditionData.rule, context));

          await this.stepLogRepo.create({
            instanceId,
            nodeId,
            nodeType: node.type,
            status: WORKFLOW_STEP_STATUSES.COMPLETED,
            inputData: { rule: conditionData.rule, contextSnapshot: context },
            outputData: { branchResult: evalResult },
            durationMs: Date.now() - startTime,
          });

          const handleToFollow = evalResult ? 'true' : 'false';
          const outgoingEdges = ast.edges.filter(
            (e) => e.source === nodeId && (!e.sourceHandle || e.sourceHandle === handleToFollow)
          );

          currentNodes.push(...outgoingEdges.map((e) => e.target));
          continue;
        }

        // 4. Handle WaitForWebhook Node (Suspend Execution)
        if (node.type === 'wait_for_webhook') {
          const webhookData = node.data as {
            timeoutSeconds?: number;
            correlationField?: string;
          };

          const pendingWebhook = await this.webhookRepo.create({
            instanceId,
            nodeId,
            tenantId: instance.tenant_id,
            expiresInSeconds: webhookData.timeoutSeconds ?? 172800,
          });

          // Inject correlation token into context so downstream or outbound actions can use it (e.g. form link)
          context['correlationKey'] = pendingWebhook.correlation_key;

          await this.stepLogRepo.create({
            instanceId,
            nodeId,
            nodeType: node.type,
            status: WORKFLOW_STEP_STATUSES.RUNNING,
            outputData: { correlationKey: pendingWebhook.correlation_key },
            durationMs: Date.now() - startTime,
          });

          await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
            status: WORKFLOW_STATUSES.SUSPENDED,
            currentNodeId: nodeId,
            currentContext: context,
          });

          // Workflow pauses here; will be resumed by resumeWithWebhook!
          return;
        }

        // 5. Handle Transform Node
        if (node.type === 'transform') {
          const transformData = node.data as {
            outputVariable: string;
            transformRule: Record<string, unknown>;
          };

          const transformedValue = evaluateConditionRule(transformData.transformRule, context);
          context[transformData.outputVariable] = transformedValue;

          await this.stepLogRepo.create({
            instanceId,
            nodeId,
            nodeType: node.type,
            status: WORKFLOW_STEP_STATUSES.COMPLETED,
            outputData: { [transformData.outputVariable]: transformedValue },
            durationMs: Date.now() - startTime,
          });

          const outgoingEdges = ast.edges.filter((e) => e.source === nodeId);
          currentNodes.push(...outgoingEdges.map((e) => e.target));
          continue;
        }

        // 6. Handle Resource Node (Centralized Resource Registry lookup + variant resolution)
        if (node.type === 'resource') {
          ensureResourceProvidersBootstrapped();
          const parsedResource = ResourceNodeDataSchema.safeParse(node.data);
          if (!parsedResource.success) {
            const err = `Invalid ResourceNode config: ${parsedResource.error.issues.map((i) => i.message).join('; ')}`;
            await this.stepLogRepo.create({
              instanceId,
              nodeId,
              nodeType: node.type,
              status: WORKFLOW_STEP_STATUSES.FAILED,
              errorDetails: err,
              durationMs: Date.now() - startTime,
            });
            await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
              status: WORKFLOW_STATUSES.FAILED,
              errorMessage: err,
            });
            return;
          }

          const resCfg = parsedResource.data;
          const customSelector = resCfg.variantSelector
            ? resolveWorkflowActionValue(resCfg.variantSelector, {
                ...instance.initial_payload,
                ...context,
              })
            : null;

          const resolutionContext = {
            tenantId: instance.tenant_id,
            patientId: String(context.patientId ?? instance.subject_patient_id ?? ''),
            customerId: context.customerId ? String(context.customerId) : null,
            patientName: String(context.patientName ?? ''),
            patientPhone: context.patientPhone ? String(context.patientPhone) : null,
            patientEmail: context.patientEmail ? String(context.patientEmail) : null,
            patientSex: context.patientSex ? String(context.patientSex) : null,
            primaryGoal: context.primaryGoal ? String(context.primaryGoal) : null,
            planTier: context.planTier ? String(context.planTier) : null,
            appointmentId: context.appointmentId ? String(context.appointmentId) : null,
            locale: (context.locale === 'en' ? 'en' : 'ar') as 'ar' | 'en',
            customSelectorValue:
              typeof customSelector === 'string' && customSelector.trim()
                ? customSelector.trim()
                : null,
            actorId: String(context.actorUserId ?? 'workflow-engine'),
          };

          const resolved =
            resCfg.selectionMode === 'specific' && resCfg.providerKey && resCfg.resourceId
              ? await resourceCatalogService.resolveResourceForPatient(
                  { providerKey: resCfg.providerKey, resourceId: resCfg.resourceId },
                  resolutionContext
                )
              : resCfg.categorySlug
                ? await resourceCatalogService.resolveByCategoryAndTags(
                    { categorySlug: resCfg.categorySlug, requiredTags: resCfg.requiredTags },
                    resolutionContext
                  )
                : null;

          if (!resolved) {
            if (resCfg.failIfUnmatched) {
              const err = `Resource node "${nodeId}" found no matching resource.`;
              await this.stepLogRepo.create({
                instanceId,
                nodeId,
                nodeType: node.type,
                status: WORKFLOW_STEP_STATUSES.FAILED,
                errorDetails: err,
                durationMs: Date.now() - startTime,
              });
              await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
                status: WORKFLOW_STATUSES.FAILED,
                errorMessage: err,
              });
              return;
            }
            context[resCfg.outputNamespace] = { matched: false };
          } else {
            const outputObj = {
              matched: true,
              ref: resolved.ref,
              title: resolved.title,
              url: resolved.directDownloadUrl ?? resolved.url,
              rawUrl: resolved.url,
              directDownloadUrl: resolved.directDownloadUrl,
              suggestedSubject: resolved.suggestedSubject,
              suggestedMessage: resolved.suggestedMessage,
              matchedVariantKey: resolved.matchedVariantKey,
              variantMatched: resolved.variantMatched,
              deliveryMode: resolved.deliveryMode,
              entitlementAvailable: resolved.entitlementAvailable,
              attachmentFilename: resolved.attachmentFilename,
            };
            context[resCfg.outputNamespace] = outputObj;
            stepHistory.push({ nodeId, output: { [resCfg.outputNamespace]: outputObj } });
          }

          await this.stepLogRepo.create({
            instanceId,
            nodeId,
            nodeType: node.type,
            status: WORKFLOW_STEP_STATUSES.COMPLETED,
            inputData: resCfg as unknown as Record<string, unknown>,
            outputData: context[resCfg.outputNamespace] as Record<string, unknown>,
            durationMs: Date.now() - startTime,
          });

          await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
            currentContext: context,
          });

          const outgoingEdges = ast.edges.filter((e) => e.source === nodeId);
          currentNodes.push(...outgoingEdges.map((e) => e.target));
          continue;
        }

        // 7. Handle Delay Node (BullMQ delayed job with multi-branch fan-out on resume)
        if (node.type === 'delay') {
          const delayData = node.data as { delayMs?: number; delayReason?: string };
          const delayMs = Math.max(1000, Number(delayData.delayMs ?? 60_000));
          const resumeAt = new Date(Date.now() + delayMs).toISOString();

          try {
            await workflowQueue.add(
              'resume-delay',
              {
                instanceId,
                workflowId: instance.workflow_id,
                tenantId: instance.tenant_id,
                nodeId,
              },
              {
                delay: delayMs,
                jobId: `delay_${instanceId}_${nodeId}`,
              }
            );
          } catch (queueErr) {
            const msg = `WorkflowDelayQueueUnavailableError: Failed to enqueue delay job for node "${nodeId}": ${(queueErr as Error).message}`;
            await this.stepLogRepo.create({
              instanceId,
              nodeId,
              nodeType: node.type,
              status: WORKFLOW_STEP_STATUSES.FAILED,
              errorDetails: msg,
              durationMs: Date.now() - startTime,
            });
            await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
              status: WORKFLOW_STATUSES.FAILED,
              errorMessage: msg,
            });
            return;
          }

          await this.stepLogRepo.create({
            instanceId,
            nodeId,
            nodeType: node.type,
            status: WORKFLOW_STEP_STATUSES.RUNNING,
            inputData: { delayMs, delayReason: delayData.delayReason ?? null },
            outputData: { resumeAt },
            durationMs: Date.now() - startTime,
          });

          await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
            status: WORKFLOW_STATUSES.SUSPENDED,
            currentNodeId: nodeId,
            currentContext: context,
          });
          return;
        }
      }

      // If finished with no more nodes
      await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
        status: WORKFLOW_STATUSES.COMPLETED,
        completedAt: formatMariaDbDateTime(),
        currentContext: context,
      });
    } catch (err) {
      await this.instanceRepo.updateState(instanceId, instance.tenant_id, {
        status: WORKFLOW_STATUSES.FAILED,
        errorMessage: (err as Error).message,
        completedAt: formatMariaDbDateTime(),
      });
    }
  }

  async resumeWithWebhook(params: {
    correlationKey: string;
    payload: Record<string, unknown>;
  }): Promise<{ success: boolean; instanceId: string }> {
    const pending = await this.webhookRepo.getByCorrelationKey(params.correlationKey);
    if (!pending || pending.status !== 'PENDING') {
      throw new Error(`Invalid or expired correlation key: ${params.correlationKey}`);
    }

    // Resolve webhook
    await this.webhookRepo.resolve(params.correlationKey, params.payload);

    const instance = await this.instanceRepo.getById(pending.instance_id);
    if (!instance) {
      throw new Error(`Instance ${pending.instance_id} not found`);
    }

    // Merge received webhook payload into instance context
    const updatedContext = {
      ...instance.current_context,
      webhookPayload: params.payload,
      ...params.payload,
    };

    await this.instanceRepo.updateState(instance.id, instance.tenant_id, {
      currentContext: updatedContext,
      status: WORKFLOW_STATUSES.RUNNING,
    });

    const definition = await this.definitionRepo.getById(instance.workflow_id, instance.tenant_id);
    if (!definition) {
      throw new Error(`Definition not found for workflow ${instance.workflow_id}`);
    }

    // Find outgoing edges from the wait_for_webhook node (handle 'resolved' or default)
    const outgoingEdges = definition.ast_definition.edges.filter(
      (e) => e.source === pending.node_id && (!e.sourceHandle || e.sourceHandle === 'resolved')
    );

    for (const edge of outgoingEdges) {
      await this.runWorkflowExecution(instance.id, definition.ast_definition, edge.target);
    }

    return { success: true, instanceId: instance.id };
  }

  /**
   * Resumes a workflow suspended on a Delay node and fans out across ALL outgoing edges.
   */
  async resumeFromDelay(params: {
    readonly instanceId: string;
    readonly delayNodeId: string;
  }): Promise<{ readonly resumed: boolean; readonly branchCount: number }> {
    const instance = await this.instanceRepo.getById(params.instanceId);
    if (!instance) {
      throw new Error(`[WorkflowEngine] Instance "${params.instanceId}" not found for delay resume.`);
    }
    const definition = await this.definitionRepo.getById(instance.workflow_id, instance.tenant_id);
    if (!definition) {
      throw new Error(`[WorkflowEngine] Definition "${instance.workflow_id}" not found for delay resume.`);
    }

    await this.stepLogRepo.create({
      instanceId: instance.id,
      nodeId: params.delayNodeId,
      nodeType: 'delay',
      status: WORKFLOW_STEP_STATUSES.COMPLETED,
      outputData: { resumedAt: new Date().toISOString() },
      durationMs: 0,
    });

    const outgoingEdges = definition.ast_definition.edges.filter(
      (e) => e.source === params.delayNodeId
    );
    if (outgoingEdges.length === 0) {
      await this.instanceRepo.updateState(instance.id, instance.tenant_id, {
        status: WORKFLOW_STATUSES.COMPLETED,
        completedAt: formatMariaDbDateTime(),
      });
      return { resumed: true, branchCount: 0 };
    }

    for (const edge of outgoingEdges) {
      await this.runWorkflowExecution(instance.id, definition.ast_definition, edge.target);
    }
    return { resumed: true, branchCount: outgoingEdges.length };
  }

  /**
   * Triggers a manual/both workflow directly for a single patient with dedup protection.
   */
  async dispatchManualWorkflow(params: {
    readonly tenantId: string;
    readonly workflowId: string;
    readonly patientId: string;
    readonly payload: Record<string, unknown>;
    readonly dedupKey?: string;
  }): Promise<{ readonly instanceId: string; readonly status: WorkflowStatus; readonly duplicate: boolean }> {
    const definition = await this.definitionRepo.getById(params.workflowId, params.tenantId);
    if (!definition) {
      throw new Error(`[WorkflowEngine] Workflow "${params.workflowId}" not found.`);
    }
    if (!definition.is_active) {
      throw new Error(`[WorkflowEngine] Workflow "${params.workflowId}" is inactive.`);
    }
    if (definition.trigger_mode === 'event') {
      throw new Error(
        `[WorkflowEngine] Workflow "${params.workflowId}" is configured for automatic events only and cannot be triggered manually.`
      );
    }

    const enrichedPayload = {
      ...params.payload,
      patientId: params.patientId,
      event: WORKFLOW_DOMAIN_EVENTS.PATIENT_MANUAL_TRIGGERED,
    };

    const instance = await this.instanceRepo.createOrIgnore({
      workflowId: definition.id,
      tenantId: params.tenantId,
      triggerEvent: WORKFLOW_DOMAIN_EVENTS.PATIENT_MANUAL_TRIGGERED,
      subjectPatientId: params.patientId,
      dedupKey: params.dedupKey ?? null,
      initialPayload: enrichedPayload,
      initialContext: { ...enrichedPayload },
      status: WORKFLOW_STATUSES.RUNNING,
    });

    if (!instance) {
      return {
        instanceId: '',
        status: WORKFLOW_STATUSES.COMPLETED,
        duplicate: true,
      };
    }

    await this.runWorkflowExecution(instance.id, definition.ast_definition);
    const updated = await this.instanceRepo.getById(instance.id, params.tenantId);
    return {
      instanceId: instance.id,
      status: (updated?.status ?? WORKFLOW_STATUSES.COMPLETED) as WorkflowStatus,
      duplicate: false,
    };
  }

  validateAst(ast: WorkflowAst) {
    return validateWorkflowAst(ast);
  }

  async getInstanceExecution(instanceId: string): Promise<WorkflowInstanceSummary | null> {
    const instance = await this.instanceRepo.getById(instanceId);
    if (!instance) return null;

    return {
      id: instance.id,
      workflowId: instance.workflow_id,
      tenantId: instance.tenant_id,
      status: instance.status as WorkflowStatus,
      triggerEvent: instance.trigger_event,
      currentNodeId: instance.current_node_id ?? null,
      startedAt: instance.started_at,
      completedAt: instance.completed_at ?? null,
      errorMessage: instance.error_message,
    };
  }
}

const FORBIDDEN_PATH_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

function lookupNestedContextValue(
  source: Record<string, unknown>,
  rawPath: string
): unknown {
  const segments = rawPath.split('.').filter(Boolean);
  if (segments.length === 0) return undefined;
  let cursor: unknown = source;
  for (const seg of segments) {
    if (FORBIDDEN_PATH_SEGMENTS.has(seg)) return undefined;
    if (cursor === null || cursor === undefined || typeof cursor !== 'object') return undefined;
    const rec = cursor as Record<string, unknown>;
    if (!Object.prototype.hasOwnProperty.call(rec, seg)) return undefined;
    cursor = rec[seg];
  }
  return cursor;
}

function resolveWorkflowActionValue(value: unknown, context: Record<string, unknown>): unknown {
  if (typeof value === 'string' && value.startsWith('$') && value.length > 1) {
    return lookupNestedContextValue(context, value.slice(1));
  }
  if (Array.isArray(value)) {
    return value.map((item) => resolveWorkflowActionValue(item, context));
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_PATH_SEGMENTS.has(k)) continue;
      const resolved = resolveWorkflowActionValue(v, context);
      if (resolved !== undefined) {
        out[k] = resolved;
      }
    }
    return out;
  }
  return value;
}

export const workflowEngineService = new WorkflowEngineService();
