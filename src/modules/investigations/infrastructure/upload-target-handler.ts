import type { IUploadTargetHandler } from '@/modules/upload-tokens/domain/upload-target-handler.port';
import { uploadTargetRegistry } from '@/modules/upload-tokens/infrastructure/upload-target-registry';
import { workflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import type { InvestigationDomain } from '../domain/investigation.enums';
import { ingestInvestigationDocuments } from '../application/ingest-documents.use-case';
import { investigationOrderRepository } from './repositories/investigation-order.repo';

function resolvePrimaryDomain(domains: readonly InvestigationDomain[]): InvestigationDomain {
  if (domains.includes('laboratory')) return 'laboratory';
  if (domains.includes('imaging')) return 'imaging';
  return 'other';
}

export const investigationOrderUploadHandler: IUploadTargetHandler = {
  targetType: 'investigation_order',

  async onDocumentsUploaded(params) {
    const order = await investigationOrderRepository.findById(params.tenantId, params.targetId);
    if (!order) {
      throw new Error(`Investigation order "${params.targetId}" not found for upload.`);
    }
    const domain = resolvePrimaryDomain(order.items.map((i) => i.domain));

    const createdResult = await ingestInvestigationDocuments({
      tenantId: params.tenantId,
      patientId: params.patientId,
      orderId: order.id,
      domain,
      entryOrigin: 'clinic_order',
      files: params.files.map((f) => ({
        fileBuffer: f.fileBuffer,
        fileName: f.fileName,
        mimeType: f.mimeType,
      })),
      actor: {
        userId: params.patientId,
        email: params.patientId,
        role: 'patient',
      },
    });

    // Resume any paused workflow instance awaiting patient webhook upload for this order
    try {
      await workflowEngineService.resumeWithWebhook({
        correlationKey: `investigation_order:${order.id}`,
        payload: {
          orderId: order.id,
          resultId: createdResult.id,
          patientId: params.patientId,
          documentCount: params.files.length,
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (!msg.includes('Invalid or expired correlation key')) {
        throw error;
      }
    }

    return { entityId: createdResult.id };
  },
};

/**
 * Ensures the `investigation_order` target handler is registered in uploadTargetRegistry.
 */
export function ensureInvestigationUploadHandlerRegistered(): void {
  if (!uploadTargetRegistry.has('investigation_order')) {
    uploadTargetRegistry.register(investigationOrderUploadHandler);
  }
}
