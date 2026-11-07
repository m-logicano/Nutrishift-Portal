import { Worker, Job } from 'bullmq';
import { queueConnection } from '@/lib/queue/client';
import { WORKFLOW_CONFIG } from '@/config/workflows';
import { workflowEngineService } from '../application/workflow-engine.service';
import { workflowWebhookRepo } from './repos/workflow-webhook.repo';

export interface WorkflowJobData {
  instanceId: string;
  workflowId: string;
  tenantId: string;
  nodeId?: string;
  correlationKey?: string;
  payload?: Record<string, unknown>;
}

export function startWorkflowWorker(): Worker {
  const worker = new Worker<WorkflowJobData>(
    WORKFLOW_CONFIG.QUEUE_NAME,
    async (job: Job<WorkflowJobData>) => {
      const { instanceId, correlationKey, payload } = job.data;

      if (job.name === 'resume-step' && correlationKey && payload) {
        await workflowEngineService.resumeWithWebhook({ correlationKey, payload });
        return { resumed: true, instanceId };
      }

      if (job.name === 'execute-workflow-instance') {
        await workflowEngineService.runWorkflowExecution(instanceId);
        return { executed: true, instanceId };
      }

      if (job.name === 'expire-webhook' && correlationKey) {
        await workflowWebhookRepo.expire(correlationKey);
        return { expired: true, correlationKey };
      }
    },
    {
      connection: queueConnection,
      concurrency: 10,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[WorkflowWorker] Job ${job?.id} failed:`, err);
  });

  return worker;
}
