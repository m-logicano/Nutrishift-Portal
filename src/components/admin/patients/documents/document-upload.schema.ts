import { z } from 'zod';
import {
  isImageFileName,
  isImageOnlyDocumentCategory,
  STORAGE_CONFIG,
  type DocumentCategory,
} from '@/config/storage';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { AdminUiLocale } from '@/config/locale';
import { buildDisplayFileName, splitFileTitleAndExtension } from '@/lib/storage/display-filename';
import { DocumentCategorySchema } from '@/modules/storage/domain/storage.types';

export { buildDisplayFileName, splitFileTitleAndExtension };

export const UPLOAD_TITLE_MAX_LENGTH = STORAGE_CONFIG.FILENAME.MAX_DISPLAY_TITLE_LENGTH;

export const UploadQueueItemSchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1),
  fileSizeBytes: z.number().nonnegative(),
  displayTitle: z.string().trim().min(1).max(UPLOAD_TITLE_MAX_LENGTH),
  extension: z.string(),
  category: DocumentCategorySchema,
});

export type UploadQueueItemMeta = z.infer<typeof UploadQueueItemSchema>;

export const BatchUploadStatusSchema = z.enum(['approved', 'pending_review']);
export type BatchUploadStatus = z.infer<typeof BatchUploadStatusSchema>;

export const PatientDocumentBatchUploadSchema = z.object({
  defaultCategory: DocumentCategorySchema,
  status: BatchUploadStatusSchema,
  items: z
    .array(UploadQueueItemSchema)
    .min(1)
    .max(STORAGE_CONFIG.DEFAULTS.MAX_BATCH_UPLOAD_FILES),
});

export type PatientDocumentBatchUploadFormValues = z.infer<typeof PatientDocumentBatchUploadSchema>;

/**
 * Builds localized Zod schema for react-hook-form batch upload validation.
 */
export function buildPatientDocumentBatchUploadSchema(locale: AdminUiLocale) {
  const v = getPatientProfileCopy(locale).subRoutes.documents.uploadDialog.validation;
  const itemSchema = z.object({
    id: z.string().min(1),
    fileName: z.string().min(1),
    fileSizeBytes: z.number().nonnegative(),
    displayTitle: z
      .string()
      .trim()
      .min(1, v.titleRequired)
      .max(UPLOAD_TITLE_MAX_LENGTH, v.titleTooLong(UPLOAD_TITLE_MAX_LENGTH)),
    extension: z.string(),
    category: DocumentCategorySchema,
  });

  return z
    .object({
      defaultCategory: DocumentCategorySchema,
      status: BatchUploadStatusSchema,
      items: z
        .array(itemSchema)
        .min(1, v.filesRequired)
        .max(
          STORAGE_CONFIG.DEFAULTS.MAX_BATCH_UPLOAD_FILES,
          v.maxFilesExceeded(STORAGE_CONFIG.DEFAULTS.MAX_BATCH_UPLOAD_FILES)
        ),
    })
    .superRefine((data, ctx) => {
      data.items.forEach((item, index) => {
        if (isImageOnlyDocumentCategory(item.category) && !isImageFileName(item.extension)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['items', index, 'category'],
            message: v.imageOnlyCategory,
          });
        }
      });
    });
}

export interface QueuedBrowserFileItem {
  readonly id: string;
  readonly file: File;
  readonly displayTitle: string;
  readonly extension: string;
  readonly category: DocumentCategory;
}
