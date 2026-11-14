import 'server-only';
import { IStorageProvider } from '../domain/storage-provider.interface';
import { ERPNextStorageProvider } from '../infrastructure/erpnext-storage.provider';
import { ClinicalDocument, DocumentCategory, DocumentLifecycleStatus } from '../domain/storage.types';
import { STORAGE_CONFIG } from '@/config/storage';
import { detectMimeTypeFromBuffer } from '@/lib/storage/magic-bytes';
import { sanitizeFileName } from '@/lib/storage/sanitize-filename';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { revalidateTag } from 'next/cache';
import { sendNotification } from '@/modules/notifications/service';
import { getPatientProfile } from '@/lib/erpnext/services';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { z } from 'zod';

export interface UploadDocumentServiceInput {
  tenantId?: string;
  fileBuffer: Buffer;
  fileName: string;
  patientId: string;
  category?: DocumentCategory;
  status?: DocumentLifecycleStatus;
  notes?: string;
  actor: {
    userId?: string;
    email: string;
    role: 'patient' | 'doctor' | 'dietitian' | 'receptionist' | 'admin' | 'system';
  };
  storageProvider?: IStorageProvider;
}

export class UploadValidationError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'UploadValidationError';
  }
}

/**
 * Orchestrates secure binary upload, validation, ERPNext private storage,
 * metadata persistence, audit logging, and notification dispatch.
 */
export async function uploadDocumentService(
  input: UploadDocumentServiceInput
): Promise<ClinicalDocument> {
  const {
    fileBuffer,
    fileName,
    patientId,
    category = 'Diet Plan',
    status = 'approved',
    actor,
    storageProvider = new ERPNextStorageProvider(),
  } = input;

  if (!fileBuffer || fileBuffer.length === 0) {
    throw new UploadValidationError('ملف فارغ أو غير صالح.', 'EMPTY_FILE');
  }

  // 1. Detect and verify MIME type via magic bytes
  const mimeType = detectMimeTypeFromBuffer(fileBuffer);

  // 2. Enforce size limits based on MIME type
  const isImage = mimeType.startsWith('image/');
  const maxAllowedBytes = isImage
    ? STORAGE_CONFIG.MAX_IMAGE_FILE_SIZE_BYTES
    : STORAGE_CONFIG.MAX_CLINICAL_FILE_SIZE_BYTES;

  if (fileBuffer.length > maxAllowedBytes) {
    const limitMb = Math.round(maxAllowedBytes / (1024 * 1024));
    throw new UploadValidationError(
      `حجم الملف يتجاوز الحد المسموح به (${limitMb} ميجابايت).`,
      'FILE_TOO_LARGE'
    );
  }

  // 3. Sanitize filename
  const { storageFileName, displayFileName } = sanitizeFileName(fileName);

  // 4. Upload binary to storage with is_private = true
  const stored = await storageProvider.upload({
    fileBuffer,
    fileName: storageFileName,
    mimeType,
    isPrivate: true,
    folder: STORAGE_CONFIG.ERPNEXT.DEFAULT_FOLDER,
    attachedToDocType: 'Patient',
    attachedToName: patientId,
  });

  // 5. If using ERPNext, attach custom category & status metadata to the File record
  if (stored.provider === 'erpnext') {
    try {
      await erpnext.put(
        `/api/resource/File/${encodeURIComponent(stored.fileId)}`,
        z.any(),
        {
          file_name: displayFileName,
          file_category: category,
          custom_document_status: status,
        }
      );
    } catch (metaErr) {
      console.warn('[Upload Document Service] Warning setting File metadata:', metaErr);
    }
  }

  // 6. Cache invalidation
  try {
    revalidateTag(`patient-${patientId}`, { expire: 0 });
    revalidateTag('doctype-file', { expire: 0 });
  } catch {
    // Non-fatal if called outside Next.js request context (e.g. tests)
  }

  // 7. Audit log
  await logAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'document.upload',
    targetType: 'File',
    targetId: stored.fileId,
    metadata: {
      patientId,
      fileName: displayFileName,
      category,
      status,
      fileSize: stored.fileSize,
      mimeType,
      isPrivate: stored.isPrivate,
    },
  });

  // 8. If approved immediately and is Diet Plan, notify patient
  if (status === 'approved' && category === 'Diet Plan') {
    await dispatchDietPlanNotification(patientId, input.tenantId);
  }

  return {
    id: stored.fileId,
    fileName: displayFileName,
    fileUrl: stored.fileUrl,
    downloadProxyUrl: `/api/storage/files/${encodeURIComponent(stored.fileId)}?action=download`,
    viewProxyUrl: `/api/storage/files/${encodeURIComponent(stored.fileId)}?action=view`,
    fileCategory: category,
    fileSize: stored.fileSize,
    mimeType,
    isPrivate: true,
    attachedToDocType: 'Patient',
    patientId,
    uploadedBy: {
      userId: actor.userId || actor.email,
      email: actor.email,
      role: actor.role,
    },
    status,
    reviewNotes: input.notes,
    creation: stored.createdAt,
    modified: stored.createdAt,
  };
}

async function dispatchDietPlanNotification(
  patientId: string,
  explicitTenantId?: string
): Promise<void> {
  try {
    const patient = await getPatientProfile(patientId);
    const targetEmail = patient?.email;

    if (targetEmail) {
      const tenantId = explicitTenantId?.trim() || getRequiredDefaultTenantId();
      await sendNotification({
        tenantId,
        channel: 'email',
        type: 'diet_plan_ready',
        to: targetEmail,
        patientId,
        templateData: {
          patientName: patient.patient_name || 'عزيزي العميل',
        },
      });
    }
  } catch (err) {
    console.warn('[Upload Document Service] Notification dispatch warning:', err);
  }
}
