import { describe, it, expect, beforeEach } from 'vitest';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';

describe('Workflow Definition Service & API Contract', () => {
  beforeEach(() => {
    workflowDefinitionRepo.clearInMemoryStore();
  });

  it('should create and retrieve a valid workflow definition', async () => {
    const created = await workflowDefinitionService.createWorkflow({
      tenantId: 'tenant-demo',
      name: 'Patient Onboarding Automation',
      triggerEvent: 'auth.user_registered',
      astDefinition: {
        nodes: [
          {
            id: 'node_trigger',
            type: 'trigger',
            position: { x: 0, y: 0 },
            data: { event: 'auth.user_registered' },
          },
          {
            id: 'node_action',
            type: 'action',
            position: { x: 200, y: 0 },
            data: { actionId: 'communications.send_whatsapp', params: {} },
          },
        ],
        edges: [
          { id: 'edge_1', source: 'node_trigger', target: 'node_action' },
        ],
      },
    });

    expect(created.id).toBeDefined();
    expect(created.name).toBe('Patient Onboarding Automation');
    expect(created.is_active).toBe(true);

    const fetched = await workflowDefinitionService.getWorkflow(created.id, 'tenant-demo');
    expect(fetched).not.toBeNull();
    expect(fetched?.name).toBe('Patient Onboarding Automation');
  });

  it('should reject creating a workflow with an invalid graph', async () => {
    await expect(
      workflowDefinitionService.createWorkflow({
        tenantId: 'tenant-demo',
        name: 'Invalid Workflow',
        triggerEvent: 'auth.user_registered',
        astDefinition: {
          nodes: [
            {
              id: 'node_a',
              type: 'action',
              position: { x: 0, y: 0 },
              data: { actionId: 'test.action', params: {} },
            },
          ],
          edges: [], // Missing trigger node!
        },
      })
    ).rejects.toThrow(/trigger node/i);
  });
});
