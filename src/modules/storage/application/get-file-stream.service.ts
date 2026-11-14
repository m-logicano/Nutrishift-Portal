import 'server-only';
import { IStorageProvider } from '../domain/storage-provider.interface';
import { ERPNextStorageProvider } from '../infrastructure/erpnext-storage.provider';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { z } from 'zod';

export class FileAccessUnauthorizedError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'FileAccessUnauthorizedError';
  }
}

export class FileAccessForbiddenError extends Error {
  constructor(message = 'Forbidden: Access denied to this file.') {
    super(message);
    this.name = 'FileAccessForbiddenError';
  }
}

export class FileNotFoundError extends Error {
  constructor(message = 'File not found.') {
    super(message);
    this.name = 'FileNotFoundError';
  }
}

const FileMetadataSchema = z.object({
  name: z.string(),
  file_name: z.string(),
  file_url: z.string(),
  is_private: z.union([z.number(), z.boolean()]).optional(),
  custom_allow_download: z.union([z.number(), z.boolean()]).optional().default(0),
  attached_to_doctype: z.string().optional().nullable(),
  attached_to_name: z.string().optional().nullable(),
  file_size: z.number().optional().nullable(),
});

export interface GetFileStreamInput {
  fileId: string;
  actor: {
    userId?: string;
    email: string;
    role: string;
    patientId?: string;
  };
  action?: 'view' | 'download';
  storageProvider?: IStorageProvider;
}

export interface GetFileStreamResult {
  stream: NodeJS.ReadableStream | ReadableStream;
  contentType: string;
  contentLength?: number;
  fileName: string;
}

export async function getFileStreamService(
  input: GetFileStreamInput
): Promise<GetFileStreamResult> {
  const {
    fileId,
    actor,
    action = 'view',
    storageProvider = new ERPNextStorageProvider(),
  } = input;

  if (!actor || !actor.role) {
    throw new FileAccessUnauthorizedError();
  }

  // 1. Fetch file record metadata from ERPNext
  let fileDoc: z.infer<typeof FileMetadataSchema>;
  try {
    fileDoc = await erpnext.get<z.infer<typeof FileMetadataSchema>>(
      `/api/resource/File/${encodeURIComponent(fileId)}`,
      FileMetadataSchema,
      { revalidate: 60 }
    );
  } catch (err) {
    console.error(`[Get File Stream Service] File not found: ${fileId}`, err);
    throw new FileNotFoundError(`File ${fileId} not found.`);
  }

  // 2. Authorization check
  const isStaff = ['admin', 'receptionist', 'doctor', 'dietitian'].includes(actor.role);
  const isOwnerPatient =
    actor.role === 'patient' &&
    fileDoc.attached_to_doctype === 'Patient' &&
    fileDoc.attached_to_name === actor.patientId;

  if (!isStaff && !isOwnerPatient) {
    throw new FileAccessForbiddenError();
  }

  // 2b. Download Governance Check (custom_allow_download: 0 = View-Only, 1 = Downloadable)
  const allowDownload = Boolean(Number(fileDoc.custom_allow_download));
  if (action === 'download' && !allowDownload && !isStaff) {
    throw new FileAccessForbiddenError('Download is disabled by clinic administration. Document is view-only.');
  }

  // 3. Retrieve stream from storage provider
  const streamResult = await storageProvider.getStream(fileDoc.file_url);

  // 4. Audit logging
  try {
    await logAudit({
      actor: actor.email || actor.userId || 'unknown',
      actorRole: actor.role,
      action: action === 'download' ? 'document.download' : 'document.view',
      targetType: 'File',
      targetId: fileId,
      metadata: {
        fileName: fileDoc.file_name,
        patientId: fileDoc.attached_to_name,
        action,
      },
    });
  } catch (auditErr) {
    console.warn('[Get File Stream Service] Warning logging audit:', auditErr);
  }

  return {
    stream: streamResult.stream,
    contentType: streamResult.contentType,
    contentLength: streamResult.contentLength || fileDoc.file_size || undefined,
    fileName: fileDoc.file_name,
  };
}
