import { z } from 'zod';
import { workflowRegistry } from '@/modules/workflows/application/workflow-registry.service';
import { inAppFeedService } from './in-app-feed.service';

export function registerNotificationsWorkflowActions(): void {
  workflowRegistry.registerAction({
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
}
