import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WORKFLOW_STATUSES } from '@/config/workflows';
import type { WorkflowAst } from '@/modules/workflows/domain/contracts/workflow-ast.contract';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';
import { workflowInstanceRepo } from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';

const TENANT_ID = 'tenant_api_test';
const mockRequirePermission = vi.fn();
const mockLogAudit = vi.fn();

vi.mock('@/lib/bootstrap/register-workflow-actions', () => ({
  ensureWorkflowActionsBootstrapped: vi.fn(),
}));

vi.mock('@/modules/auth/application/permission-engine', () => ({
  UnauthorizedError: class UnauthorizedError extends Error {
    constructor(message = 'Forbidden') {
      super(message);
    }
  },
  requirePermission: (...args: unknown[]) => mockRequirePermission(...args),
}));

vi.mock('@/modules/tenants/application/resolve-authorized-tenant', () => ({
  resolveAuthorizedTenantId: vi.fn().mockResolvedValue({ tenantId: 'tenant_api_test' }),
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
}));

import { GET as listGet, POST as createPost } from '../route';
import { DELETE as itemDelete, GET as itemGet, PUT as itemPut } from '../[workflowId]/route';
import { UnauthorizedError } from '@/modules/auth/application/permission-engine';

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

describe('/api/workflows CRUD route handlers', () => {
  beforeEach(() => {
    workflowDefinitionRepo.clearInMemoryStore();
    workflowInstanceRepo.clearInMemoryStore();
    mockRequirePermission.mockReset().mockResolvedValue({
      userId: 'admin_1',
      roleId: 'admin',
      permissions: ['admin:settings:general'],
      isImpersonating: false,
    });
    mockLogAudit.mockReset().mockResolvedValue(undefined);
  });

  it('POST creates workflow with triggerMode & categoryTag and logs audit event', async () => {
    const req = new NextRequest('http://localhost/api/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Welcome Automation',
        description: 'Sends welcome message',
        triggerEvent: 'auth.user_registered',
        triggerMode: 'both',
        categoryTag: 'onboarding',
        isActive: true,
        astDefinition: VALID_AST,
      }),
    });

    const res = await createPost(req);
    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      success: boolean;
      workflow: { id: string; trigger_mode: string; category_tag: string };
    };
    expect(json.success).toBe(true);
    expect(json.workflow.trigger_mode).toBe('both');
    expect(json.workflow.category_tag).toBe('onboarding');
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: 'admin_1',
        actorRole: 'admin',
        action: 'workflow.create',
        targetType: 'WorkflowDefinition',
        targetId: json.workflow.id,
      })
    );

    const listRes = await listGet(new NextRequest('http://localhost/api/workflows'));
    const listJson = (await listRes.json()) as { workflows: Array<{ id: string }> };
    expect(listJson.workflows).toHaveLength(1);
  });

  it('PUT updates metadata and logs audit event; returns 404 when missing', async () => {
    const created = await workflowDefinitionRepo.create({
      tenantId: TENANT_ID,
      name: 'Original Name',
      triggerEvent: 'auth.user_registered',
      astDefinition: VALID_AST,
    });

    const putRes = await itemPut(
      new NextRequest(`http://localhost/api/workflows/${created.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Updated Name',
          description: 'Added description',
          categoryTag: 'retention',
          isActive: false,
        }),
      }),
      { params: Promise.resolve({ workflowId: created.id }) }
    );

    expect(putRes.status).toBe(200);
    const putJson = (await putRes.json()) as {
      workflow: { name: string; description: string; category_tag: string; is_active: boolean };
    };
    expect(putJson.workflow.name).toBe('Updated Name');
    expect(putJson.workflow.description).toBe('Added description');
    expect(putJson.workflow.category_tag).toBe('retention');
    expect(putJson.workflow.is_active).toBe(false);
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'workflow.update', targetId: created.id })
    );

    const missingRes = await itemPut(
      new NextRequest('http://localhost/api/workflows/wfd_missing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Nope' }),
      }),
      { params: Promise.resolve({ workflowId: 'wfd_missing' }) }
    );
    expect(missingRes.status).toBe(404);
  });

  it('DELETE returns 200 on success, 409 on in-flight instances, 404 on missing, and 403 on unauthorized', async () => {
    const created = await workflowDefinitionRepo.create({
      tenantId: TENANT_ID,
      name: 'Deletable Flow',
      triggerEvent: 'auth.user_registered',
      astDefinition: VALID_AST,
    });

    const delRes = await itemDelete(
      new NextRequest(`http://localhost/api/workflows/${created.id}`, { method: 'DELETE' }),
      { params: Promise.resolve({ workflowId: created.id }) }
    );
    expect(delRes.status).toBe(200);
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'workflow.delete', targetId: created.id })
    );

    const afterGet = await itemGet(
      new NextRequest(`http://localhost/api/workflows/${created.id}`),
      { params: Promise.resolve({ workflowId: created.id }) }
    );
    expect(afterGet.status).toBe(404);

    // Second delete returns 404
    const secondDel = await itemDelete(
      new NextRequest(`http://localhost/api/workflows/${created.id}`, { method: 'DELETE' }),
      { params: Promise.resolve({ workflowId: created.id }) }
    );
    expect(secondDel.status).toBe(404);

    // Workflow with suspended run returns 409
    const busy = await workflowDefinitionRepo.create({
      tenantId: TENANT_ID,
      name: 'Busy Flow',
      triggerEvent: 'auth.user_registered',
      astDefinition: VALID_AST,
    });
    await workflowInstanceRepo.create({
      workflowId: busy.id,
      tenantId: TENANT_ID,
      triggerEvent: 'auth.user_registered',
      initialPayload: {},
      status: WORKFLOW_STATUSES.SUSPENDED,
    });

    const conflictRes = await itemDelete(
      new NextRequest(`http://localhost/api/workflows/${busy.id}`, { method: 'DELETE' }),
      { params: Promise.resolve({ workflowId: busy.id }) }
    );
    expect(conflictRes.status).toBe(409);
    const conflictJson = (await conflictRes.json()) as { inFlightCount: number };
    expect(conflictJson.inFlightCount).toBe(1);

    // Unauthorized returns 403
    mockRequirePermission.mockRejectedValueOnce(new UnauthorizedError('admin:settings:general'));
    const unauthRes = await itemDelete(
      new NextRequest(`http://localhost/api/workflows/${busy.id}`, { method: 'DELETE' }),
      { params: Promise.resolve({ workflowId: busy.id }) }
    );
    expect(unauthRes.status).toBe(403);
  });
});
