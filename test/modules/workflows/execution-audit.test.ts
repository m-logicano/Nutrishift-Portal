import { describe, it, expect, beforeEach } from 'vitest';
import { workflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';
import { workflowInstanceRepo } from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';
import { workflowStepLogRepo } from '@/modules/workflows/infrastructure/repos/workflow-step-log.repo';
import { bootstrapDefaultWorkflowActions } from '@/modules/workflows/application/bootstrap-default-actions';

describe('Workflow Execution Audit & Step Logging (User Story 5)', () => {
  beforeEach(() => {
    workflowDefinitionRepo.clearInMemoryStore();
    workflowInstanceRepo.clearInMemoryStore();
    workflowStepLogRepo.clearInMemoryStore();
    bootstrapDefaultWorkflowActions();
  });

  it('should accurately log each executed step with duration, status, and input/output payloads', async () => {
    const workflow = await workflowDefinitionService.createWorkflow({
      tenantId: 'tenant-demo',
      name: 'Audit Trace Test Flow',
      triggerEvent: 'test.event',
      astDefinition: {
        nodes: [
          {
            id: 'n_trig',
            type: 'trigger',
            position: { x: 0, y: 0 },
            data: { event: 'test.event' },
          },
          {
            id: 'n_action',
            type: 'action',
            position: { x: 200, y: 0 },
            data: {
              actionId: 'notifications.send_in_app',
              params: {
                recipientUserId: 'user_audit',
                title: 'Audit Test',
                message: 'Verifying audit trail recording',
              },
            },
          },
        ],
        edges: [{ id: 'e1', source: 'n_trig', target: 'n_action' }],
      },
    });

    const dispatch = await workflowEngineService.dispatchTriggerEvent({
      tenantId: 'tenant-demo',
      event: 'test.event',
      payload: { user_id: 'usr_100', source: 'unit_test' },
    });

    const instanceId = dispatch.instanceIds[0];
    const summary = await workflowEngineService.getInstanceExecution(instanceId);

    expect(summary).not.toBeNull();
    expect(summary?.status).toBe('COMPLETED');
    expect(summary?.triggerEvent).toBe('test.event');

    const logs = await workflowStepLogRepo.listByInstance(instanceId);
    expect(logs).toHaveLength(2);

    const actionLog = logs.find((l) => l.node_id === 'n_action');
    expect(actionLog?.status).toBe('COMPLETED');
    expect(actionLog?.action_id).toBe('notifications.send_in_app');
    expect(actionLog?.input_data?.recipientUserId).toBe('user_audit');
    expect(actionLog?.output_data?.notificationId).toBeDefined();
    expect(actionLog?.duration_ms).toBeGreaterThanOrEqual(0);
  });
});
