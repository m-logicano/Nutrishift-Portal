import { workflowRegistry } from '@/modules/workflows/application/workflow-registry.service';
import { registerCommunicationsWorkflowActions } from '@/modules/communications/application/workflow-actions';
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

/**
 * Composition Root for Workflow Action Registration.
 * Inverts dependencies: Domain modules never import the registry singleton;
 * they receive the registry contract and register their capabilities.
 */
export function bootstrapAllWorkflowActions(registry: IWorkflowRegistry): void {
  registerCommunicationsWorkflowActions(registry);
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

/**
 * Convenience bootstrap helper for default standalone process initialization.
 */
export function bootstrapDefaultWorkflowActions(): void {
  bootstrapAllWorkflowActions(workflowRegistry);
}
