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
  WORKFLOW_STATUSES,
  WORKFLOW_STEP_STATUSES,
  WorkflowStatus,
} from '@/config/workflows';
import {
  IWorkflowEngineService,
  WorkflowInstanceSummary,
} from '../domain/contracts/workflow-engine.contract';
import { WorkflowAst, WorkflowNode } from '../domain/contracts/workflow-ast.contract';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { bootstrapDefaultWorkflowActions } from './bootstrap-default-actions';

export class WorkflowEngineService implements IWorkflowEngineService {
  constructor(
    private readonly instanceRepo: WorkflowInstanceRepository = workflowInstanceRepo,
    private readonly definitionRepo: WorkflowDefinitionRepository = workflowDefinitionRepo,
    private readonly stepLogRepo: WorkflowStepLogRepository = workflowStepLogRepo,
    private readonly webhookRepo: WorkflowWebhookRepository = workflowWebhookRepo,
    private readonly registry: WorkflowRegistryService = workflowRegistry
  ) {
    bootstrapDefaultWorkflowActions();
  }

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

          // Evaluate param variables from context (e.g., if param is a string starting with $ context lookup)
          const resolvedParams: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(actionData.params || {})) {
            if (typeof v === 'string' && v.startsWith('$')) {
              const varKey = v.slice(1);
              resolvedParams[k] = context[varKey] !== undefined ? context[varKey] : v;
            } else {
              resolvedParams[k] = v;
            }
          }

          // Execute Action
          const actionResult = await actionContract.execute(resolvedParams, {
            instanceId,
            workflowId: instance.workflow_id,
            tenantId: instance.tenant_id,
            triggerEvent: instance.trigger_event,
            initialPayload: instance.initial_payload,
            variables: context,
            stepHistory: [],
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

          // Merge output into context
          if (actionResult.output) {
            Object.assign(context, actionResult.output);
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

export const workflowEngineService = new WorkflowEngineService();
