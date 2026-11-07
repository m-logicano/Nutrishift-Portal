import { workflowDefinitionService } from '../application/workflow-definition.service';
import { workflowInstanceRepo } from './repos/workflow-instance.repo';
import { getWorkflowQueue } from '@/lib/queue/client';
import { WORKFLOW_STATUSES } from '@/config/workflows';
import { bootstrapDefaultWorkflowActions } from '../application/bootstrap-default-actions';

export interface DomainEventPayload {
  event: string;
  tenantId?: string;
  payload: Record<string, unknown>;
}

export class DomainEventBusListener {
  async handleEvent(params: DomainEventPayload): Promise<string[]> {
    bootstrapDefaultWorkflowActions();

    const tenantId = params.tenantId || 'tenant-default';
    const activeWorkflows = await workflowDefinitionService.listActiveByTrigger(tenantId, params.event);

    const instanceIds: string[] = [];

    for (const workflow of activeWorkflows) {
      // 1. Create WorkflowInstance in MariaDB
      const instance = await workflowInstanceRepo.create({
        workflowId: workflow.id,
        tenantId,
        triggerEvent: params.event,
        initialPayload: params.payload,
        initialContext: {
          event: params.event,
          ...params.payload,
        },
        status: WORKFLOW_STATUSES.PENDING,
      });

      instanceIds.push(instance.id);

      // 2. Dispatch job to BullMQ queue
      try {
        const queue = getWorkflowQueue();
        await queue.add(
          'execute-workflow-instance',
          {
            instanceId: instance.id,
            workflowId: workflow.id,
            tenantId,
          },
          {
            jobId: `wf-${instance.id}`,
            removeOnComplete: true,
          }
        );
      } catch (err) {
        console.error(`[EventBusListener] Failed to enqueue workflow job for instance ${instance.id}:`, err);
      }
    }

    return instanceIds;
  }
}

export const domainEventBus = new DomainEventBusListener();

/**
 * Public helper to publish a domain event from any module in the portal
 */
export async function publishDomainEvent(
  event: string,
  payload: Record<string, unknown>,
  tenantId = 'tenant-default'
): Promise<string[]> {
  return domainEventBus.handleEvent({ event, payload, tenantId });
}
