import { describe, it, expect, beforeEach } from 'vitest';
import { workflowRegistry } from '@/modules/workflows/application/workflow-registry.service';
import { z } from 'zod';

describe('Workflow Registry (Decoupled Module Inversion)', () => {
  beforeEach(() => {
    workflowRegistry.clear();
  });

  it('should register and retrieve actions with strict input validation', async () => {
    workflowRegistry.registerAction({
      id: 'communications.send_whatsapp',
      module: 'communications',
      label: 'Send WhatsApp Message',
      description: 'Sends a WhatsApp template message',
      inputSchema: z.object({
        recipientPhone: z.string().min(10),
        templateName: z.string().min(1),
      }),
      execute: async (input) => {
        return {
          success: true,
          output: { messageId: 'msg_123', sentTo: input.recipientPhone },
        };
      },
    });

    const action = workflowRegistry.getAction('communications.send_whatsapp');
    expect(action).toBeDefined();
    expect(action?.label).toBe('Send WhatsApp Message');

    const result = await action!.execute(
      { recipientPhone: '+201001234567', templateName: 'welcome_patient' },
      {
        instanceId: 'inst_1',
        workflowId: 'wf_1',
        tenantId: 'tenant-demo',
        triggerEvent: 'auth.user_registered',
        initialPayload: {},
        variables: {},
        stepHistory: [],
      }
    );

    expect(result.success).toBe(true);
    expect(result.output?.messageId).toBe('msg_123');
  });

  it('should register triggers and list them cleanly', () => {
    workflowRegistry.registerTrigger({
      event: 'auth.user_registered',
      module: 'auth',
      label: 'Patient Registered',
      description: 'Fired when a new patient signs up',
      payloadSchema: z.object({
        userId: z.string(),
        email: z.string().email(),
      }),
    });

    const trigger = workflowRegistry.getTrigger('auth.user_registered');
    expect(trigger).toBeDefined();
    expect(trigger?.module).toBe('auth');
    expect(workflowRegistry.listTriggers()).toHaveLength(1);
  });
});
