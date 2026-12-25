import { beforeEach, describe, expect, it } from 'vitest';
import { WORKFLOW_STATUSES } from '@/config/workflows';
import type { WorkflowAst } from '../../domain/contracts/workflow-ast.contract';
import { WorkflowInFlightError, WorkflowNotFoundError } from '../../domain/types';
import { WorkflowDefinitionRepository } from '../../infrastructure/repos/workflow-definition.repo';
import { WorkflowInstanceRepository } from '../../infrastructure/repos/workflow-instance.repo';
import { WorkflowDefinitionService } from '../workflow-definition.service';

const TENANT_A = 'tenant_a';
const TENANT_B = 'tenant_b';

const VALID_AST: WorkflowAst = {
  nodes: [
    {
      id: 'n_trigger',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { event: 'auth.user_registered' },
    },
  ],
  edges: [],
};

describe('WorkflowDefinitionService CRUD & soft delete', () => {
  let defRepo: WorkflowDefinitionRepository;
  let instRepo: WorkflowInstanceRepository;
  let service: WorkflowDefinitionService;

  beforeEach(() => {
    defRepo = new WorkflowDefinitionRepository();
    instRepo = new WorkflowInstanceRepository();
    service = new WorkflowDefinitionService(defRepo, instRepo);
  });

  it('supports full create, read, update, and soft delete lifecycle', async () => {
    const created = await service.createWorkflow({
      tenantId: TENANT_A,
      name: 'Onboarding Flow',
      description: 'Initial description',
      triggerEvent: 'auth.user_registered',
      triggerMode: 'both',
      categoryTag: 'onboarding',
      isActive: true,
      astDefinition: VALID_AST,
    });

    expect(created.version).toBe(1);
    expect(created.deleted_at).toBeNull();
    expect(created.category_tag).toBe('onboarding');

    const updated = await service.updateWorkflow(created.id, TENANT_A, {
      name: 'Onboarding Flow v2',
      description: 'Updated description',
      categoryTag: 'care',
      isActive: false,
    });
    expect(updated.version).toBe(2);
    expect(updated.name).toBe('Onboarding Flow v2');
    expect(updated.description).toBe('Updated description');
    expect(updated.category_tag).toBe('care');
    expect(updated.is_active).toBe(false);

    const deleted = await service.deleteWorkflow(created.id, TENANT_A);
    expect(deleted.is_active).toBe(false);
    expect(deleted.deleted_at).toBeTruthy();

    expect(await service.getWorkflow(created.id, TENANT_A)).toBeNull();
    expect(await service.listWorkflows(TENANT_A)).toHaveLength(0);
    expect(await service.listActiveByTrigger(TENANT_A, 'auth.user_registered')).toHaveLength(0);
    expect(await defRepo.listManualTriggerable(TENANT_A)).toHaveLength(0);

    const preserved = await defRepo.getById(created.id, TENANT_A, { includeDeleted: true });
    expect(preserved?.name).toBe('Onboarding Flow v2');
    expect(preserved?.deleted_at).toBeTruthy();
  });

  it('blocks deletion with WorkflowInFlightError when PENDING, RUNNING, or SUSPENDED instances exist', async () => {
    for (const status of [
      WORKFLOW_STATUSES.PENDING,
      WORKFLOW_STATUSES.RUNNING,
      WORKFLOW_STATUSES.SUSPENDED,
    ]) {
      const wf = await service.createWorkflow({
        tenantId: TENANT_A,
        name: `Flow ${status}`,
        triggerEvent: 'auth.user_registered',
        astDefinition: VALID_AST,
      });

      await instRepo.create({
        workflowId: wf.id,
        tenantId: TENANT_A,
        triggerEvent: 'auth.user_registered',
        initialPayload: {},
        status,
      });

      await expect(service.deleteWorkflow(wf.id, TENANT_A)).rejects.toThrow(WorkflowInFlightError);
      expect(await service.getWorkflow(wf.id, TENANT_A)).not.toBeNull();
    }
  });

  it('allows deletion when only COMPLETED, FAILED, or CANCELLED instances exist', async () => {
    const wf = await service.createWorkflow({
      tenantId: TENANT_A,
      name: 'Historical Flow',
      triggerEvent: 'auth.user_registered',
      astDefinition: VALID_AST,
    });

    for (const status of [
      WORKFLOW_STATUSES.COMPLETED,
      WORKFLOW_STATUSES.FAILED,
      WORKFLOW_STATUSES.CANCELLED,
    ]) {
      await instRepo.create({
        workflowId: wf.id,
        tenantId: TENANT_A,
        triggerEvent: 'auth.user_registered',
        initialPayload: {},
        status,
      });
    }

    const deleted = await service.deleteWorkflow(wf.id, TENANT_A);
    expect(deleted.deleted_at).toBeTruthy();

    const ledgerRows = await instRepo.listForLedger(TENANT_A, { workflowId: wf.id });
    expect(ledgerRows).toHaveLength(3);
  });

  it('throws WorkflowNotFoundError for missing or cross-tenant IDs', async () => {
    const wf = await service.createWorkflow({
      tenantId: TENANT_A,
      name: 'Tenant A Flow',
      triggerEvent: 'auth.user_registered',
      astDefinition: VALID_AST,
    });

    await expect(service.deleteWorkflow('wfd_missing', TENANT_A)).rejects.toThrow(
      WorkflowNotFoundError
    );
    await expect(service.deleteWorkflow(wf.id, TENANT_B)).rejects.toThrow(WorkflowNotFoundError);
    await expect(
      service.updateWorkflow(wf.id, TENANT_B, { name: 'Cross-tenant edit' })
    ).rejects.toThrow(WorkflowNotFoundError);
  });

  it('filters executions ledger by workflowId and status', async () => {
    const wf1 = await service.createWorkflow({
      tenantId: TENANT_A,
      name: 'WF1',
      triggerEvent: 'ev.1',
      astDefinition: VALID_AST,
    });
    const wf2 = await service.createWorkflow({
      tenantId: TENANT_A,
      name: 'WF2',
      triggerEvent: 'ev.2',
      astDefinition: VALID_AST,
    });

    await instRepo.create({
      workflowId: wf1.id,
      tenantId: TENANT_A,
      triggerEvent: 'ev.1',
      initialPayload: {},
      status: WORKFLOW_STATUSES.COMPLETED,
    });
    await instRepo.create({
      workflowId: wf1.id,
      tenantId: TENANT_A,
      triggerEvent: 'ev.1',
      initialPayload: {},
      status: WORKFLOW_STATUSES.FAILED,
    });
    await instRepo.create({
      workflowId: wf2.id,
      tenantId: TENANT_A,
      triggerEvent: 'ev.2',
      initialPayload: {},
      status: WORKFLOW_STATUSES.COMPLETED,
    });

    expect(await instRepo.listForLedger(TENANT_A, { workflowId: wf1.id })).toHaveLength(2);
    expect(
      await instRepo.listForLedger(TENANT_A, {
        workflowId: wf1.id,
        status: WORKFLOW_STATUSES.FAILED,
      })
    ).toHaveLength(1);
    expect(
      await instRepo.listForLedger(TENANT_A, { status: WORKFLOW_STATUSES.COMPLETED })
    ).toHaveLength(2);
  });
});
