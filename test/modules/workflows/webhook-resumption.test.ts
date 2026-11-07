import { describe, it, expect, beforeEach } from 'vitest';
import { workflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';
import { workflowInstanceRepo } from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';
import { workflowStepLogRepo } from '@/modules/workflows/infrastructure/repos/workflow-step-log.repo';
import { workflowWebhookRepo } from '@/modules/workflows/infrastructure/repos/workflow-webhook.repo';
import { bootstrapDefaultWorkflowActions } from '@/modules/workflows/application/bootstrap-default-actions';

describe('Workflow Pause & Webhook Resumption (User Story 4)', () => {
  beforeEach(() => {
    workflowDefinitionRepo.clearInMemoryStore();
    workflowInstanceRepo.clearInMemoryStore();
    workflowStepLogRepo.clearInMemoryStore();
    workflowWebhookRepo.clearInMemoryStore();
    bootstrapDefaultWorkflowActions();
  });

  it('should suspend workflow at wait_for_webhook and resume when webhook is submitted', async () => {
    // 1. Create a workflow that pauses waiting for a patient intake form webhook
    const workflow = await workflowDefinitionService.createWorkflow({
      tenantId: 'tenant-demo',
      name: 'Intake Form Flow with Suspension',
      triggerEvent: 'auth.user_registered',
      astDefinition: {
        nodes: [
          {
            id: 'n_trigger',
            type: 'trigger',
            position: { x: 0, y: 0 },
            data: { event: 'auth.user_registered' },
          },
          {
            id: 'n_wait_form',
            type: 'wait_for_webhook',
            position: { x: 200, y: 0 },
            data: {
              webhookSlug: 'patient-intake-form',
              timeoutSeconds: 86400,
              correlationField: 'token',
            },
          },
          {
            id: 'n_post_form_alert',
            type: 'action',
            position: { x: 400, y: 0 },
            data: {
              actionId: 'notifications.send_in_app',
              params: {
                recipientUserId: 'doctor_1',
                title: 'Patient Intake Form Received',
                message: 'Patient has completed their intake form.',
              },
            },
          },
        ],
        edges: [
          { id: 'e1', source: 'n_trigger', target: 'n_wait_form' },
          { id: 'e2', source: 'n_wait_form', target: 'n_post_form_alert', sourceHandle: 'resolved' },
        ],
      },
    });

    // 2. Trigger workflow
    const dispatch = await workflowEngineService.dispatchTriggerEvent({
      tenantId: 'tenant-demo',
      event: 'auth.user_registered',
      payload: {
        patientId: 'PAT-0042',
        name: 'Sara Nour',
      },
    });

    const instanceId = dispatch.instanceIds[0];
    const instanceBeforeWebhook = await workflowInstanceRepo.getById(instanceId);

    // 3. Verify workflow is SUSPENDED and correlation token was generated
    expect(instanceBeforeWebhook?.status).toBe('SUSPENDED');
    expect(instanceBeforeWebhook?.current_node_id).toBe('n_wait_form');

    const correlationKey = instanceBeforeWebhook?.current_context.correlationKey as string;
    expect(correlationKey).toBeDefined();
    expect(correlationKey).toMatch(/^cor_/);

    const pendingRecord = await workflowWebhookRepo.getByCorrelationKey(correlationKey);
    expect(pendingRecord?.status).toBe('PENDING');

    // 4. Simulate external incoming webhook callback (e.g., from Google Forms / Typeform)
    const resumeResult = await workflowEngineService.resumeWithWebhook({
      correlationKey,
      payload: {
        blood_type: 'A+',
        weight_kg: 68,
        allergies: ['None'],
      },
    });

    expect(resumeResult.success).toBe(true);

    // 5. Verify workflow resumed and COMPLETED downstream action
    const instanceAfterWebhook = await workflowInstanceRepo.getById(instanceId);
    expect(instanceAfterWebhook?.status).toBe('COMPLETED');
    expect(instanceAfterWebhook?.current_context.blood_type).toBe('A+');

    const stepLogs = await workflowStepLogRepo.listByInstance(instanceId);
    expect(stepLogs).toHaveLength(3); // trigger, wait_for_webhook, post_form_alert
  });
});
