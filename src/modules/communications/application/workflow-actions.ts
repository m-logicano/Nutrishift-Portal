import { z } from 'zod';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';
import { communicationService } from './communication.service';

export function registerCommunicationsWorkflowActions(registry: IWorkflowRegistry): void {
  registry.registerAction({
    id: 'communications.send_whatsapp',
    module: 'communications',
    label: 'Send WhatsApp Message',
    description: 'Sends an automated WhatsApp notification to a patient or staff member',
    inputSchema: z.object({
      recipientPhone: z.string().min(8),
      messageBody: z.string().min(1),
      templateName: z.string().optional(),
    }),
    execute: async (input, context) => {
      try {
        const result = await communicationService.sendMessage({
          tenantId: context.tenantId,
          sourceModule: 'workflows',
          correlationId: context.instanceId,
          recipientId: input.recipientPhone,
          channel: 'whatsapp',
          destination: input.recipientPhone,
          body: input.messageBody,
        });

        return {
          success: true,
          output: {
            messageId: result.messageId,
            status: result.status,
          },
        };
      } catch (err) {
        return {
          success: false,
          error: (err as Error).message,
        };
      }
    },
  });
}
