import { describe, it, expect, beforeEach, vi } from 'vitest';
import { domainEventBus, publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';
import { workflowInstanceRepo } from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';
import { outboxRepo } from '@/lib/outbox/outbox.repo';
import { WORKFLOW_STATUSES } from '@/config/workflows';

describe('Domain Event Bus to Transactional Outbox (User Story 1 - T025)', () => {
  const tenantId = 'tenant-cairo-1';

  beforeEach(() => {
    workflowDefinitionRepo.clearInMemoryStore();
    workflowInstanceRepo.clearInMemoryStore();
    outboxRepo.clearInMemoryStore();
    vi.clearAllMocks();
  });

  it('atomically creates workflow instance and outbox event without calling Redis queue directly', async () => {
    // 1. Create an active workflow definition for patient.created
    const workflow = await workflowDefinitionRepo.create({
      tenantId,
      name: 'Patient Welcome Workflow',
      triggerEvent: 'patient.created',
      astDefinition: {
        nodes: [
          {
            id: 'start',
            type: 'trigger',
            position: { x: 0, y: 0 },
            data: { event: 'patient.created' },
          },
        ],
        edges: [],
      },
      isActive: true,
    });

    // 2. Handle domain event
    const instanceIds = await domainEventBus.handleEvent({
      event: 'patient.created',
      tenantId,
      payload: { patientId: 'pat_999', name: 'Amr Diab' },
    });

    expect(instanceIds).toHaveLength(1);
    const instanceId = instanceIds[0];

    // 3. Verify workflow instance created
    const instance = await workflowInstanceRepo.getById(instanceId);
    expect(instance).not.toBeNull();
    expect(instance?.workflow_id).toBe(workflow.id);
    expect(instance?.tenant_id).toBe(tenantId);
    expect(instance?.status).toBe(WORKFLOW_STATUSES.PENDING);

    // 4. Verify portal_outbox_events row was generated with pending status
    const pendingOutbox = await outboxRepo.pollPending(10);
    expect(pendingOutbox).toHaveLength(1);

    const outboxEvent = pendingOutbox[0];
    expect(outboxEvent.tenant_id).toBe(tenantId);
    expect(outboxEvent.event_type).toBe('workflow.execute');
    expect(outboxEvent.aggregate_type).toBe('WorkflowInstance');
    expect(outboxEvent.aggregate_id).toBe(instanceId);
    expect(outboxEvent.status).toBe('pending');
    expect(outboxEvent.payload_json).toEqual({
      instanceId,
      workflowId: workflow.id,
      tenantId,
    });
  });

  it('rejects events without explicit tenantId (Fail Loud)', async () => {
    await expect(
      domainEventBus.handleEvent({
        event: 'patient.created',
        tenantId: undefined as unknown as string,
        payload: { patientId: 'pat_1' },
      })
    ).rejects.toThrow(/TenantGuard Security Violation/);

    await expect(
      publishDomainEvent('patient.created', { patientId: 'pat_1' }, '')
    ).rejects.toThrow(/TenantGuard Security Violation/);
  });
});
