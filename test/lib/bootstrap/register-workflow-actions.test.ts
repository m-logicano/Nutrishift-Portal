import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { IWorkflowRegistry, WorkflowActionContract } from '@/modules/workflows/domain/contracts/workflow-registry.contract';
import { bootstrapAllWorkflowActions } from '@/lib/bootstrap/register-workflow-actions';

describe('bootstrapAllWorkflowActions (Composition Root)', () => {
  let mockRegistry: IWorkflowRegistry;
  const registeredIds: string[] = [];

  beforeEach(() => {
    registeredIds.length = 0;
    mockRegistry = {
      registerAction: vi.fn((action: WorkflowActionContract<unknown>) => {
        registeredIds.push(action.id);
      }) as unknown as IWorkflowRegistry['registerAction'],
      getAction: vi.fn(),
      listActions: vi.fn(() => []),
      registerTrigger: vi.fn(),
      getTrigger: vi.fn(),
      listTriggers: vi.fn(() => []),
    };
  });

  it('registers all required action IDs into the provided registry port', () => {
    bootstrapAllWorkflowActions(mockRegistry);
    expect(registeredIds).toContain('communications.send_whatsapp');
    expect(registeredIds).toContain('notifications.send_in_app');
    expect(registeredIds).toContain('roster.assign_assistant');
  });

  it('inverts dependencies so domain modules export parameterized registration functions', async () => {
    const comm = await import('@/modules/communications/application/workflow-actions');
    const notif = await import('@/modules/notifications/application/workflow-actions');
    const roster = await import('@/modules/roster/application/workflow-actions');

    expect(typeof comm.registerCommunicationsWorkflowActions).toBe('function');
    expect(typeof notif.registerNotificationsWorkflowActions).toBe('function');
    expect(typeof roster.registerRosterWorkflowActions).toBe('function');
  });
});
