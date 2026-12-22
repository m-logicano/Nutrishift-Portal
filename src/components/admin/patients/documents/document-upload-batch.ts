import { z } from 'zod';
import { uploadDocumentAction } from '@/actions/storage';
import type { DocumentCategory } from '@/config/storage';
import { getStorageCopy } from '@/copy/storage';
import type { AdminUiLocale } from '@/config/locale';
import { formatZodError } from '@/lib/validation/zod-error';
import {
  buildDisplayFileName,
  splitFileTitleAndExtension,
  type BatchUploadStatus,
  type UploadQueueItemMeta,
} from './document-upload.schema';

export interface BatchUploadOutcome {
  readonly succeededCount: number;
  readonly failedItems: readonly UploadQueueItemMeta[];
  readonly itemErrors: Readonly<Record<string, string>>;
}

/**
 * Converts newly dropped/selected Files into RHF queue metadata items.
 */
export function buildQueuedUploadItems(
  files: readonly File[],
  startIndex: number,
  defaultCategory: DocumentCategory
): Array<{ readonly file: File; readonly meta: UploadQueueItemMeta }> {
  return files.map((file, idx) => {
    const id = `${Date.now()}-${startIndex + idx}-${Math.random().toString(36).slice(2, 7)}`;
    const { displayTitle, extension } = splitFileTitleAndExtension(file.name, file.type);
    return {
      file,
      meta: {
        id,
        fileName: file.name,
        fileSizeBytes: file.size,
        displayTitle,
        extension,
        category: defaultCategory,
      },
    };
  });
}

function buildUploadPayload(
  patientId: string,
  file: File,
  item: UploadQueueItemMeta,
  status: BatchUploadStatus
): FormData {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('patientId', patientId);
  formData.append('category', item.category);
  formData.append('status', status);
  formData.append('displayName', buildDisplayFileName(item.displayTitle, item.extension));
  return formData;
}

/**
 * Uploads queued items sequentially via uploadDocumentAction and separates succeeded vs failed rows.
 */
export async function uploadQueuedFilesBatch(params: {
  readonly patientId: string;
  readonly items: readonly UploadQueueItemMeta[];
  readonly fileMap: Readonly<Record<string, File>>;
  readonly status: BatchUploadStatus;
  readonly locale: AdminUiLocale;
}): Promise<BatchUploadOutcome> {
  const storageCopy = getStorageCopy(params.locale);
  let succeededCount = 0;
  const failedItems: UploadQueueItemMeta[] = [];
  const itemErrors: Record<string, string> = {};

  for (const item of params.items) {
    const file = params.fileMap[item.id];
    if (!file) {
      failedItems.push(item);
      itemErrors[item.id] = storageCopy.errors.noFileSelected;
      continue;
    }

    try {
      const payload = buildUploadPayload(params.patientId, file, item, params.status);
      const res = await uploadDocumentAction(payload);
      if (res.success) {
        succeededCount += 1;
      } else {
        failedItems.push(item);
        itemErrors[item.id] = res.error || storageCopy.errors.uploadFailed;
      }
    } catch (err: unknown) {
      failedItems.push(item);
      itemErrors[item.id] =
        err instanceof z.ZodError
          ? formatZodError(err, storageCopy.errors.uploadFailed)
          : err instanceof Error
            ? err.message
            : storageCopy.errors.uploadFailed;
    }
  }

  return { succeededCount, failedItems, itemErrors };
}
