import { z } from 'zod';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';
import { inAppFeedService } from './in-app-feed.service';
import {
  NotificationOrchestrator,
  notificationOrchestrator,
} from './orchestrator.service';

export function registerNotificationsWorkflowActions(
  registry: IWorkflowRegistry,
  orchestrator: NotificationOrchestrator = notificationOrchestrator
): void {
  registry.registerAction({
    id: 'notifications.send_in_app',
    module: 'notifications',
    label: 'Send In-App Notification',
    description: 'Pushes an in-app banner or feed alert to a clinic staff member or patient',
    inputSchema: z.object({
      recipientUserId: z.string().min(1),
      title: z.string().min(1),
      message: z.string().min(1),
      actionUrl: z.string().optional(),
    }),
    execute: async (input, context) => {
      try {
        const item = await inAppFeedService.createNotification({
          tenantId: context.tenantId,
          recipientUserId: input.recipientUserId,
          category: 'system',
          title: input.title,
          message: input.message,
          actionUrl: input.actionUrl,
          metadataJson: {
            workflowInstanceId: context.instanceId,
          },
        });

        return {
          success: true,
          output: {
            notificationId: item.id,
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

  registry.registerAction({
    id: 'notifications.notify',
    module: 'notifications',
    label: 'Orchestrate Omnichannel Notification',
    description: 'Delivers notification to user across preferred channels (in-app, SMS, WhatsApp, email)',
    inputSchema: z.object({
      recipientUserId: z.string().min(1),
      title: z.string().min(1),
      message: z.string().min(1),
      category: z.enum(['appointment', 'clinical', 'billing', 'system', 'general']).default('system'),
      priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
      actionUrl: z.string().optional(),
    }),
    execute: async (input, context) => {
      try {
        const result = await orchestrator.notify({
          eventId: `wf_notif_${context.instanceId}_${Date.now()}`,
          tenantId: context.tenantId,
          recipientUserId: input.recipientUserId,
          category: input.category,
          priority: input.priority,
          eventType: 'workflow.notification',
          title: input.title,
          message: input.message,
          actionUrl: input.actionUrl,
          occurredAt: new Date(),
        });

        return {
          success: true,
          output: {
            notificationId: result.notificationId,
            inAppDelivered: result.inAppDelivered,
            externalDispatches: result.externalDispatches,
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
