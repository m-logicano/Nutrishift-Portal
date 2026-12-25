import { workflowRegistry } from '@/modules/workflows/application/workflow-registry.service';
import { publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import { registerAiWorkflowActions } from '@/modules/ai/application/workflow-actions';
import { aiGatewayService } from '@/modules/ai/application/ai-gateway.service';
import { getFileStreamService } from '@/modules/storage/application/get-file-stream.service';
import { registerCommunicationsWorkflowActions } from '@/modules/communications/application/workflow-actions';
import { registerResourcesWorkflowActions } from '@/modules/resources/application/workflow-actions';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { registerAppointmentsWorkflowActions } from '@/modules/appointments/application/workflow-actions';
import { registerWorkflowUtilityActions } from '@/modules/workflows/application/register-utility-actions';
import { communicationService } from '@/modules/communications/application/communication.service';
import { registerNotificationsWorkflowActions } from '@/modules/notifications/application/workflow-actions';
import { registerRosterWorkflowActions } from '@/modules/roster/application/workflow-actions';
import { registerInvestigationsWorkflowActions } from '@/modules/investigations/application/workflow-actions';
import { extractInvestigationResult } from '@/modules/investigations/application/extract-investigation.use-case';
import { retryInvestigationEhrSync } from '@/modules/investigations/application/verify-result.use-case';
import {
  ensureDefaultInvestigationAlertSinksRegistered,
  investigationAlertSinkRegistry,
} from '@/modules/investigations/infrastructure/alert-sink-registry';
import { investigationOrderRepository } from '@/modules/investigations/infrastructure/repositories/investigation-order.repo';
import { investigationResultRepository } from '@/modules/investigations/infrastructure/repositories/investigation-result.repo';
import { getPatientProfile } from '@/lib/erpnext/services';
import { scopedUploadTokenService } from '@/modules/upload-tokens/application/scoped-upload-token.service';
import { NotificationOrchestrator } from '@/modules/notifications/application/orchestrator.service';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';

async function streamToBuffer(stream: NodeJS.ReadableStream | ReadableStream): Promise<Buffer> {
  if ('getReader' in stream) {
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }
    return Buffer.concat(chunks);
  }
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

/**
 * Composition Root for Workflow Action Registration.
 * Inverts dependencies: Domain modules never import the registry singleton;
 * they receive the registry contract and register their capabilities.
 */
export function bootstrapAllWorkflowActions(registry: IWorkflowRegistry): void {
  aiGatewayService.setDomainEventPublisher({
    async publish(eventName, tenantId, payload) {
      await publishDomainEvent(eventName, payload as Record<string, unknown>, tenantId);
    },
  });

  registerAiWorkflowActions(registry, {
    async loadDocumentAttachment(documentId) {
      const { stream, contentType } = await getFileStreamService({
        fileId: documentId,
        actor: {
          userId: 'system-workflow',
          role: 'admin',
          email: 'workflow@system.local',
        },
        action: 'download',
      });
      const fileBuffer = await streamToBuffer(stream);
      return { fileBuffer, mimeType: contentType };
    },
  });

  ensureResourceProvidersBootstrapped();
  registerCommunicationsWorkflowActions(registry);
  registerResourcesWorkflowActions(registry);
  registerAppointmentsWorkflowActions(registry);
  registerWorkflowUtilityActions(registry);
  const orchestrator = new NotificationOrchestrator(communicationService);
  registerNotificationsWorkflowActions(registry, orchestrator);
  registerRosterWorkflowActions(registry);
  registerInvestigationsWorkflowActions(registry, {
    async mintUploadLink({ tenantId, orderId, actorId }) {
      const order = await investigationOrderRepository.findById(tenantId, orderId);
      if (!order) {
        throw new Error(`Investigation order "${orderId}" not found for upload link minting.`);
      }
      const patient = await getPatientProfile(order.patientId);
      return scopedUploadTokenService.issueToken({
        tenantId,
        patientId: order.patientId,
        patientFullName: patient?.patient_name ?? null,
        target: {
          targetType: 'investigation_order',
          targetId: order.id,
          orderNumber: order.orderNumber,
        },
        requestedItemsSummary: order.items.map((i) => i.testNameEn),
        prepInstructionsSummary: order.prepSummaryAr
          ? order.prepSummaryAr.split(' | ')
          : order.prepSummaryEn
            ? order.prepSummaryEn.split(' | ')
            : [],
        createdBy: actorId,
      });
    },
    async extractDocument({ tenantId, resultId, actorId }) {
      const updated = await extractInvestigationResult({ tenantId, resultId, actorId });
      return { status: updated.status, criticalCount: updated.criticalCount };
    },
    async syncErpnextEhr({ tenantId, resultId, actorId }) {
      const updated = await retryInvestigationEhrSync({
        tenantId,
        resultId,
        actor: { userId: actorId, email: actorId, role: 'system' },
      });
      return {
        state: updated.ehrSyncStatus.state,
        externalDocName: updated.ehrSyncStatus.externalDocName,
      };
    },
    async dispatchCriticalAlert({ tenantId, resultId }) {
      ensureDefaultInvestigationAlertSinksRegistered();
      const res = await investigationResultRepository.findById(tenantId, resultId);
      if (!res) return { criticalCount: 0 };
      const flaggedNames =
        res.verifiedPayload?.domain === 'laboratory'
          ? res.verifiedPayload.analytes.filter((a) => a.flag === 'critical').map((a) => a.analyteNameEn)
          : res.extractedPayload?.domain === 'laboratory'
            ? res.extractedPayload.analytes.filter((a) => a.flag === 'critical').map((a) => a.analyteNameEn)
            : [];
      await investigationAlertSinkRegistry.dispatch({
        tenantId,
        patientId: res.patientId,
        resultId: res.id,
        domain: res.domain,
        criticalCount: res.criticalCount,
        abnormalCount: res.abnormalCount,
        flaggedAnalyteNames: flaggedNames,
        verifiedAt: res.verifiedAt ?? res.updatedAt,
      });
      return { criticalCount: res.criticalCount };
    },
  });
}

const WORKFLOW_BOOTSTRAP_KEY = '__nutrishiftWorkflowActionsBootstrapped';

/**
 * Idempotently initializes workflow actions and AI domain event wiring in Next.js or Worker runtimes.
 */
export function ensureWorkflowActionsBootstrapped(): void {
  const g = globalThis as Record<string, unknown>;
  if (g[WORKFLOW_BOOTSTRAP_KEY] === true) {
    return;
  }
  bootstrapAllWorkflowActions(workflowRegistry);
  g[WORKFLOW_BOOTSTRAP_KEY] = true;
}

/**
 * Convenience bootstrap helper for default standalone process initialization.
 */
export function bootstrapDefaultWorkflowActions(): void {
  ensureWorkflowActionsBootstrapped();
}
