import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  IWorkflowRegistry,
  WorkflowActionContract,
  WorkflowExecutionContext,
  WorkflowTriggerContract,
} from '@/modules/workflows/domain/contracts/workflow-registry.contract';

const mocks = vi.hoisted(() => ({
  sendMessage: vi.fn(),
  findExisting: vi.fn(),
}));

vi.mock('../communication.service', () => ({
  communicationService: { sendMessage: mocks.sendMessage },
}));

vi.mock('../../infrastructure/communication-message.repo', () => ({
  communicationMessageRepo: {
    findNonFailedByCorrelationAndDestination: mocks.findExisting,
  },
}));

import { registerCommunicationsWorkflowActions } from '../workflow-actions';

function createStubRegistry(): IWorkflowRegistry {
  const actions = new Map<string, WorkflowActionContract>();
  const triggers = new Map<string, WorkflowTriggerContract>();
  return {
    registerAction(action) {
      actions.set(action.id, action as unknown as WorkflowActionContract);
    },
    getAction: (id) => actions.get(id),
    listActions: () => Array.from(actions.values()),
    registerTrigger(trigger) {
      triggers.set(trigger.event, trigger as unknown as WorkflowTriggerContract);
    },
    getTrigger: (event) => triggers.get(event),
    listTriggers: () => Array.from(triggers.values()),
  };
}

const context: WorkflowExecutionContext = {
  instanceId: 'wfi_100',
  workflowId: 'wf_weight_loss_25_tips',
  tenantId: 'tenant_1',
  triggerEvent: 'appointment.examination_completed',
  initialPayload: { patientId: 'PAT-1', appointmentId: 'APT-99', patientName: 'Sara' },
  variables: { guideDownloadUrl: 'https://drive.google.com/uc?export=download&id=ABC1234567' },
  stepHistory: [],
};

describe('communications.send_whatsapp workflow action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findExisting.mockResolvedValue(null);
    mocks.sendMessage.mockResolvedValue({ messageId: 'msg_1', status: 'queued' });
  });

  it('interpolates {{variables}}, forwards templateKey, and uses outbox dispatch mode', async () => {
    const registry = createStubRegistry();
    registerCommunicationsWorkflowActions(registry);
    const action = registry.getAction('communications.send_whatsapp')!;

    const res = await action.execute(
      {
        recipientPhone: '+201001234567',
        messageBody: 'أهلاً {{patientName}} — الرابط: {{guideDownloadUrl}}',
        templateName: 'diet_25_tips_ar',
        autoConvertDirectDownload: true,
        sendAsDocument: false,
        dispatchMode: 'outbox',
        idempotencyKey: 'tips-25-diet:{{appointmentId}}',
      },
      context
    );

    expect(res.success).toBe(true);
    expect(mocks.findExisting).toHaveBeenCalledWith(
      'tenant_1',
      'tips-25-diet:APT-99',
      '+201001234567'
    );
    expect(mocks.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        correlationId: 'tips-25-diet:APT-99',
        idempotencyKey: 'tips-25-diet:APT-99',
        recipientId: 'PAT-1',
        body: 'أهلاً Sara — الرابط: https://drive.google.com/uc?export=download&id=ABC1234567',
        templateKey: 'diet_25_tips_ar',
        dispatchMode: 'outbox',
      })
    );
  });

  it('skips duplicate sends when a non-failed message already exists in DB', async () => {
    mocks.findExisting.mockResolvedValue({ id: 'msg_existing', status: 'dispatched' });
    const registry = createStubRegistry();
    registerCommunicationsWorkflowActions(registry);
    const action = registry.getAction('communications.send_whatsapp')!;

    const res = await action.execute(
      {
        recipientPhone: '+201001234567',
        messageBody: 'Hi {{patientName}}',
        autoConvertDirectDownload: true,
        sendAsDocument: false,
        dispatchMode: 'outbox',
        idempotencyKey: 'tips-25-diet:{{appointmentId}}',
      },
      context
    );

    expect(res).toEqual({
      success: true,
      output: { messageId: 'msg_existing', status: 'dispatched', skippedDuplicate: true },
    });
    expect(mocks.sendMessage).not.toHaveBeenCalled();
  });
});
