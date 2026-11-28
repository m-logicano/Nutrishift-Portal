import 'server-only';
import { logAudit } from '@/lib/audit/logger';
import type { IStorageProvider } from '../domain/storage-provider.interface';
import {
  FileAccessForbiddenError,
  FileAccessUnauthorizedError,
  FileNotFoundError,
} from '../domain/storage.errors';
import { getStorageProvider } from '../infrastructure/storage-provider.factory';
import {
  evaluateFileAccessPolicy,
  fetchStoredFileMetadata,
  type FileAccessActor,
  type StoredFileMetadata,
} from './file-access-policy';

export { FileAccessUnauthorizedError, FileAccessForbiddenError, FileNotFoundError };

export interface GetFileStreamInput {
  fileId: string;
  actor: FileAccessActor;
  action?: 'view' | 'download';
  storageProvider?: IStorageProvider;
}

export interface GetFileStreamResult {
  stream: NodeJS.ReadableStream | ReadableStream;
  contentType: string;
  contentLength?: number;
  fileName: string;
}

function assertAuthorizedAccess(
  fileDoc: StoredFileMetadata,
  actor: FileAccessActor,
  action: 'view' | 'download'
): void {
  const decision = evaluateFileAccessPolicy(fileDoc, actor, action);
  if (decision.allowed) {
    return;
  }
  if (decision.code === 'UNAUTHORIZED') {
    throw new FileAccessUnauthorizedError(decision.reason);
  }
  throw new FileAccessForbiddenError(decision.reason);
}

/**
 * Retrieves an authorized private file stream from the active storage provider and logs access.
 */
export async function getFileStreamService(
  input: GetFileStreamInput
): Promise<GetFileStreamResult> {
  const { fileId, actor, action = 'view', storageProvider } = input;

  if (!actor || !actor.role) {
    throw new FileAccessUnauthorizedError();
  }

  const fileDoc = await fetchStoredFileMetadata(fileId);
  assertAuthorizedAccess(fileDoc, actor, action);

  const provider = storageProvider ?? getStorageProvider();
  const streamResult = await provider.getStream(fileDoc.file_url);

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

  return {
    stream: streamResult.stream,
    contentType: streamResult.contentType,
    contentLength: streamResult.contentLength || fileDoc.file_size || undefined,
    fileName: fileDoc.file_name,
  };
}
