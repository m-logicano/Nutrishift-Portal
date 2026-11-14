import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { workflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';
import { workflowInstanceRepo } from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';
import { workflowStepLogRepo } from '@/modules/workflows/infrastructure/repos/workflow-step-log.repo';
import { bootstrapDefaultWorkflowActions } from '@/lib/bootstrap/register-workflow-actions';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Patient Onboarding Workflow Integration Test (User Story 3)', () => {
  const originalVaultKey = process.env.COMMUNICATION_VAULT_KEY;
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    workflowDefinitionRepo.clearInMemoryStore();
    workflowInstanceRepo.clearInMemoryStore();
    workflowStepLogRepo.clearInMemoryStore();
    providerAccountRepo.clear();
    await providerAccountRepo.saveAccount({
      tenantId: 'tenant-clinic-1',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Workflow Test Evolution API',
      senderIdentity: '201000000001',
      unencryptedConfig: {
        baseUrl: 'https://evolution.mdibridge.com',
        apiKey: 'evo_workflow_test_key',
        instanceName: 'workflow-test',
        senderPhone: '201000000001',
      },
      isDefault: true,
    });
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ key: { id: 'wamid_workflow_1' } }), { status: 201 })
    );
    bootstrapDefaultWorkflowActions();
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalVaultKey;
    globalThis.fetch = originalFetch;
  });

  it('should execute end-to-end user registration workflow with staff assignment and notifications', async () => {
    // 1. Create Onboarding Workflow Definition
    await workflowDefinitionService.createWorkflow({
      tenantId: 'tenant-clinic-1',
      name: 'New Patient Onboarding & Staff Assignment',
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
            id: 'node_assign',
            type: 'action',
            position: { x: 200, y: 0 },
            data: {
              actionId: 'roster.assign_assistant',
              params: {
                patientId: '$patientId',
                branch: '$branch',
              },
            },
          },
          {
            id: 'node_alert_assistant',
            type: 'action',
            position: { x: 400, y: -50 },
            data: {
              actionId: 'notifications.send_in_app',
              params: {
                recipientUserId: '$assignedAssistantId',
                title: 'New Patient Assigned',
                message: 'A new patient has been assigned to your queue.',
              },
            },
          },
          {
            id: 'node_whatsapp_patient',
            type: 'action',
            position: { x: 400, y: 50 },
            data: {
              actionId: 'communications.send_whatsapp',
              params: {
                recipientPhone: '$phone',
                messageBody: 'Welcome to Nutrishift! Please fill your intake form.',
              },
            },
          },
        ],
        edges: [
          { id: 'e1', source: 'node_trigger', target: 'node_assign' },
          { id: 'e2', source: 'node_assign', target: 'node_alert_assistant' },
          { id: 'e3', source: 'node_assign', target: 'node_whatsapp_patient' },
        ],
      },
    });

    // 2. Dispatch the trigger event
    const dispatchResult = await workflowEngineService.dispatchTriggerEvent({
      tenantId: 'tenant-clinic-1',
      event: 'auth.user_registered',
      payload: {
        patientId: 'PAT-0099',
        patientName: 'Ahmed Mahmoud',
        phone: '+201001234567',
        branch: 'Downtown',
      },
    });

    expect(dispatchResult.instanceIds).toHaveLength(1);
    const instanceId = dispatchResult.instanceIds[0];

    // 3. Verify workflow completed
    const instance = await workflowInstanceRepo.getById(instanceId);
    expect(instance).not.toBeNull();
    expect(instance?.status).toBe('COMPLETED');
    expect(instance?.current_context.assignedAssistantId).toBeDefined();

    // 4. Verify step logs
    const stepLogs = await workflowStepLogRepo.listByInstance(instanceId);
    expect(stepLogs).toHaveLength(4); // trigger, assign, alert_assistant, whatsapp_patient
    expect(stepLogs.every((l) => l.status === 'COMPLETED')).toBe(true);
  });
});
