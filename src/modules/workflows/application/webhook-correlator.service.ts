import {
  workflowWebhookRepo,
  WorkflowWebhookRepository,
  CreatePendingWebhookInput,
} from '../infrastructure/repos/workflow-webhook.repo';
import { workflowEngineService } from './workflow-engine.service';
import { WorkflowPendingWebhookEntity } from '../domain/types';

export class WebhookCorrelatorService {
  constructor(private readonly repo: WorkflowWebhookRepository = workflowWebhookRepo) {}

  async createPendingWebhook(input: CreatePendingWebhookInput): Promise<WorkflowPendingWebhookEntity> {
    return this.repo.create(input);
  }

  async getPendingWebhook(correlationKey: string): Promise<WorkflowPendingWebhookEntity | null> {
    return this.repo.getByCorrelationKey(correlationKey);
  }

  async handleIncomingWebhook(correlationKey: string, payload: Record<string, unknown>): Promise<{
    success: boolean;
    instanceId: string;
  }> {
    return workflowEngineService.resumeWithWebhook({
      correlationKey,
      payload,
    });
  }
}

export const webhookCorrelatorService = new WebhookCorrelatorService();
