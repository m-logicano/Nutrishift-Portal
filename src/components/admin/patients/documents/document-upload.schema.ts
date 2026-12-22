import path from 'node:path';
import { z } from 'zod';
import {
  isImageFileName,
  isImageOnlyDocumentCategory,
  STORAGE_CONFIG,
  type DocumentCategory,
} from '@/config/storage';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { AdminUiLocale } from '@/config/locale';
import { DocumentCategorySchema } from '@/modules/storage/domain/storage.types';

export const UPLOAD_TITLE_MAX_LENGTH = 120;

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

/**
 * Splits a raw filename into a clean editable base title and lowercase extension.
 */
export function splitFileTitleAndExtension(
  rawFileName: string,
  mimeType?: string
): {
  readonly displayTitle: string;
  readonly extension: string;
} {
  const cleanName = path.basename((rawFileName || STORAGE_CONFIG.FILENAME.DEFAULT_NAME).trim());
  const rawExt = path.extname(cleanName).toLowerCase();
  const stem = path.basename(cleanName, path.extname(cleanName)).trim();
  const mimeFallbackExt =
    mimeType && mimeType in STORAGE_CONFIG.MIME_TO_EXTENSION
      ? STORAGE_CONFIG.MIME_TO_EXTENSION[
          mimeType as keyof typeof STORAGE_CONFIG.MIME_TO_EXTENSION
        ]
      : undefined;
  return {
    displayTitle: (stem || STORAGE_CONFIG.FILENAME.FALLBACK_BASE_NAME).slice(
      0,
      UPLOAD_TITLE_MAX_LENGTH
    ),
    extension: rawExt || mimeFallbackExt || STORAGE_CONFIG.FILENAME.DEFAULT_EXTENSION,
  };
}

/**
 * Recombines an edited title with the original extension without duplicating extensions.
 */
export function buildDisplayFileName(displayTitle: string, extension: string): string {
  const trimmed = path.basename(displayTitle.trim());
  const normalizedExt = extension.startsWith('.') ? extension.toLowerCase() : `.${extension.toLowerCase()}`;
  if (!trimmed) {
    return `${STORAGE_CONFIG.FILENAME.FALLBACK_BASE_NAME}${normalizedExt}`;
  }
  const currentExt = path.extname(trimmed).toLowerCase();
  if (currentExt === normalizedExt) {
    return trimmed;
  }
  return `${trimmed}${normalizedExt}`;
}

export interface QueuedBrowserFileItem {
  readonly id: string;
  readonly file: File;
  readonly displayTitle: string;
  readonly extension: string;
  readonly category: DocumentCategory;
}
