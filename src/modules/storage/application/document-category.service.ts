import 'server-only';
import { z } from 'zod';
import { logAudit } from '@/lib/audit/logger';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';
import { FileNotFoundError, StorageUpstreamError } from '../domain/storage.errors';
import { DocumentCategorySchema, type DocumentCategory } from '../domain/storage.types';
import { invalidatePatientFileCache } from './storage-cache.helper';

export interface UpdateDocumentCategoryInput {
  readonly documentId: string;
  readonly patientId: string;
  readonly category: DocumentCategory;
  readonly previousCategory?: string;
  readonly actor: {
    readonly email: string;
    readonly role: string;
  };
}

const UpdateDocumentCategoryInputSchema = z.object({
  documentId: z.string().trim().min(1),
  patientId: z.string().trim().min(1),
  category: DocumentCategorySchema,
  previousCategory: z.string().trim().optional(),
});

/**
 * Updates a File document's clinical category in ERPNext, invalidates patient file caches,
 * and writes a `document.categorize` audit trail entry.
 */
export async function updateDocumentCategoryService(
  input: UpdateDocumentCategoryInput
): Promise<boolean> {
  const parsed = UpdateDocumentCategoryInputSchema.parse({
    documentId: input.documentId,
    patientId: input.patientId,
    category: input.category,
    previousCategory: input.previousCategory,
  });

  try {
    await erpnext.put(`/api/resource/File/${encodeURIComponent(parsed.documentId)}`, z.any(), {
      file_category: parsed.category,
    });
  } catch (err) {
    if (err instanceof ERPNextApiError && err.status === 404) {
      throw new FileNotFoundError(`File "${parsed.documentId}" not found.`);
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new StorageUpstreamError(
      'ERPNextFileCategory',
      `Failed to update category for documentId="${parsed.documentId}", patientId="${parsed.patientId}": ${detail}`,
      err instanceof ERPNextApiError ? err.status : undefined,
      err
    );
  }

  invalidatePatientFileCache(parsed.patientId);

  await logAudit({
    actor: input.actor.email,
    actorRole: input.actor.role,
    action: 'document.categorize',
    targetType: 'File',
    targetId: parsed.documentId,
    metadata: {
      patientId: parsed.patientId,
      category: parsed.category,
      previousCategory: parsed.previousCategory,
    },
  });

  return true;
}
