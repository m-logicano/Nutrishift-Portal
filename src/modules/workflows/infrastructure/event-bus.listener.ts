import { workflowDefinitionService } from '../application/workflow-definition.service';
import { workflowInstanceRepo } from './repos/workflow-instance.repo';
import { outboxRepo } from '@/lib/outbox/outbox.repo';
import { getMariaDbPool } from '@/server/db/pool';
import { WORKFLOW_STATUSES } from '@/config/workflows';
import { requireTenantId } from '@/lib/db/tenant-guard';

export interface DomainEventPayload {
  event: string;
  tenantId?: string;
  payload: Record<string, unknown>;
  dedupKey?: string;
}

export class DomainEventBusListener {
  async handleEvent(params: DomainEventPayload): Promise<string[]> {
    const tenantId = requireTenantId(params.tenantId, 'DomainEventBusListener.handleEvent');
    const activeWorkflows = await workflowDefinitionService.listActiveByTrigger(tenantId, params.event);

    const instanceIds: string[] = [];
    const pool = getMariaDbPool();

    if (pool) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        for (const workflow of activeWorkflows) {
          const instance = await workflowInstanceRepo.createWithConnection(connection, {
            workflowId: workflow.id,
            tenantId,
            triggerEvent: params.event,
            dedupKey: params.dedupKey ?? null,
            initialPayload: params.payload,
            initialContext: {
              event: params.event,
              ...params.payload,
            },
            status: WORKFLOW_STATUSES.PENDING,
          });

          if (!instance) {
            console.info(
              `[DomainEventBus] Deduped workflow instance skipped. workflowId=${workflow.id} event=${params.event} dedupKey=${params.dedupKey}`
            );
            continue;
          }

          await outboxRepo.insertEvent(connection, {
            tenantId,
            eventType: 'workflow.execute',
            aggregateType: 'WorkflowInstance',
            aggregateId: instance.id,
            payloadJson: {
              instanceId: instance.id,
              workflowId: workflow.id,
              tenantId,
            },
          });

          instanceIds.push(instance.id);
        }

        await connection.commit();
      } catch (err) {
        await connection.rollback();
        throw err;
      } finally {
        connection.release();
      }
    } else {
      // Ephemeral fallback driver for automated unit test execution
      for (const workflow of activeWorkflows) {
        const instance = await workflowInstanceRepo.createOrIgnore({
          workflowId: workflow.id,
          tenantId,
          triggerEvent: params.event,
          dedupKey: params.dedupKey ?? null,
          initialPayload: params.payload,
          initialContext: {
            event: params.event,
            ...params.payload,
          },
          status: WORKFLOW_STATUSES.PENDING,
        });

        if (!instance) {
          continue;
        }

        await outboxRepo.insertEvent(null, {
          tenantId,
          eventType: 'workflow.execute',
          aggregateType: 'WorkflowInstance',
          aggregateId: instance.id,
          payloadJson: {
            instanceId: instance.id,
            workflowId: workflow.id,
            tenantId,
          },
        });

        instanceIds.push(instance.id);
      }
    }

    return instanceIds;
  }
}

export const domainEventBus = new DomainEventBusListener();

export async function publishDomainEvent(
  event: string,
  payload: Record<string, unknown>,
  tenantId?: string,
  options?: { readonly dedupKey?: string }
): Promise<string[]> {
  const verifiedTenantId = requireTenantId(tenantId, 'publishDomainEvent');
  return domainEventBus.handleEvent({
    event,
    tenantId: verifiedTenantId,
    payload,
    dedupKey: options?.dedupKey,
  });
}
