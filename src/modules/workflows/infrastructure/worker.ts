import { Worker, type Job } from 'bullmq';
import { WORKFLOW_CONFIG } from '@/config/workflows';
import { ensureWorkflowActionsBootstrapped } from '@/lib/bootstrap/register-workflow-actions';
import { queueConnection } from '@/lib/queue/client';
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
  ensureWorkflowActionsBootstrapped();

  const worker = new Worker<WorkflowJobData>(
    WORKFLOW_CONFIG.QUEUE_NAME,
    async (job: Job<WorkflowJobData>) => {
      ensureWorkflowActionsBootstrapped();
      const { instanceId, correlationKey, payload } = job.data;

      if (job.name === 'resume-step' && correlationKey && payload) {
        await workflowEngineService.resumeWithWebhook({ correlationKey, payload });
        return { resumed: true, instanceId };
      }

      if (job.name === 'resume-delay' && job.data.nodeId) {
        const res = await workflowEngineService.resumeFromDelay({
          instanceId,
          delayNodeId: job.data.nodeId,
        });
        return { resumed: res.resumed, branchCount: res.branchCount, instanceId };
      }

      if (job.name === 'workflow.execute') {
        await workflowEngineService.runWorkflowExecution(instanceId);
        return { executed: true, instanceId };
      }

      if (job.name === 'expire-webhook' && correlationKey) {
        await workflowWebhookRepo.expire(correlationKey);
        return { expired: true, correlationKey };
      }
      return null;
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
