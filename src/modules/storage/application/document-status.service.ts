import 'server-only';
import { z } from 'zod';
import { logAudit } from '@/lib/audit/logger';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';
import { FileNotFoundError, StorageUpstreamError } from '../domain/storage.errors';
import { dispatchDietPlanNotification } from './diet-plan-notification.helper';
import { fetchStoredFileMetadata } from './file-access-policy';
import { invalidatePatientFileCache } from './storage-cache.helper';

export interface UpdateDocumentStatusInput {
  tenantId?: string;
  documentId: string;
  patientId: string;
  status: 'approved' | 'rejected';
  notes?: string;
  actor: {
    email: string;
    role: string;
  };
}

const UpdateDocumentStatusInputSchema = z.object({
  documentId: z.string().trim().min(1),
  patientId: z.string().trim().min(1),
  status: z.enum(['approved', 'rejected']),
});

/**
 * Updates a File document's lifecycle review status in ERPNext, invalidates cache,
 * records an audit trail entry, and dispatches patient notification on approval.
 */
export async function updateDocumentStatusService(
  input: UpdateDocumentStatusInput
): Promise<boolean> {
  const { documentId, patientId, status, notes, actor, tenantId } = input;
  UpdateDocumentStatusInputSchema.parse({ documentId, patientId, status });

  const fileMetadata = await fetchStoredFileMetadata(documentId, 0);

  try {
    await erpnext.put(`/api/resource/File/${encodeURIComponent(documentId)}`, z.any(), {
      custom_document_status: status,
    });
  } catch (err) {
    if (err instanceof ERPNextApiError && err.status === 404) {
      throw new FileNotFoundError(`File "${documentId}" not found.`);
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new StorageUpstreamError(
      'ERPNextFileStatus',
      `Failed to update document status for documentId="${documentId}", patientId="${patientId}": ${detail}`,
      err instanceof ERPNextApiError ? err.status : undefined,
      err
    );
  }

  invalidatePatientFileCache(patientId);

  await logAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: status === 'approved' ? 'document.approve' : 'document.reject',
    targetType: 'File',
    targetId: documentId,
    metadata: { patientId, status, notes },
  });

  if (status === 'approved' && fileMetadata.file_category === 'Diet Plan') {
    await dispatchDietPlanNotification(patientId, tenantId);
  }

  return true;
}
