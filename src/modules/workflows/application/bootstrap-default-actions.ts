import { registerCommunicationsWorkflowActions } from '@/modules/communications/application/workflow-actions';
import { registerNotificationsWorkflowActions } from '@/modules/notifications/application/workflow-actions';
import { registerRosterWorkflowActions } from '@/modules/roster/application/workflow-actions';

let isBootstrapped = false;

export function bootstrapDefaultWorkflowActions(): void {
  if (isBootstrapped) return;

  registerCommunicationsWorkflowActions();
  registerNotificationsWorkflowActions();
  registerRosterWorkflowActions();

  isBootstrapped = true;
}
