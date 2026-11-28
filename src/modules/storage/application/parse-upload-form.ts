import { STORAGE_CONFIG } from '@/config/storage';
import { STORAGE_COPY } from '@/copy/storage';
import { formatZodError } from '@/lib/validation/zod-error';
import { UploadValidationError } from '../domain/storage.errors';
import {
  UploadFileMetadataSchema,
  type AttachedDocType,
  type DocumentCategory,
  type DocumentLifecycleStatus,
} from '../domain/storage.types';

export interface ParsedUploadFormInput {
  readonly fileBuffer: Buffer;
  readonly fileName: string;
  readonly patientId: string;
  readonly category: DocumentCategory;
  readonly status: DocumentLifecycleStatus;
  readonly notes?: string;
  readonly attachedToDocType: AttachedDocType;
}

export interface ParseUploadFormOptions {
  readonly overridePatientId?: string;
  readonly defaultCategory?: DocumentCategory;
  readonly forcedStatus?: DocumentLifecycleStatus;
  readonly defaultStatus?: DocumentLifecycleStatus;
}

/**
 * Extracts and Zod-validates multipart FormData payloads shared by upload routes and Server Actions.
 */
export async function parseUploadFormData(
  formData: FormData,
  options: ParseUploadFormOptions = {}
): Promise<ParsedUploadFormInput> {
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    throw new UploadValidationError(STORAGE_COPY.ar.errors.noFileSelected, 'NO_FILE_SELECTED', 400);
  }

  const rawPatientId =
    options.overridePatientId ?? ((formData.get('patientId') as string | null)?.trim() || '');
  if (!rawPatientId) {
    throw new UploadValidationError(STORAGE_COPY.ar.errors.patientRequired, 'PATIENT_REQUIRED', 400);
  }

  const rawCategory = (formData.get('category') as string | null)?.trim();
  const rawStatus = options.forcedStatus ?? (formData.get('status') as string | null)?.trim();
  const rawNotes = (formData.get('notes') as string | null)?.trim();

  const parsed = UploadFileMetadataSchema.safeParse({
    patientId: rawPatientId,
    category: rawCategory || options.defaultCategory || STORAGE_CONFIG.DEFAULTS.CATEGORY,
    status: rawStatus || options.defaultStatus || STORAGE_CONFIG.DEFAULTS.STATUS,
    notes: rawNotes || undefined,
    attachedToDocType: STORAGE_CONFIG.DEFAULTS.ATTACHED_TO_DOCTYPE,
  });

  if (!parsed.success) {
    throw new UploadValidationError(
      formatZodError(parsed.error, STORAGE_COPY.ar.errors.uploadFailed),
      'INVALID_UPLOAD_METADATA',
      400
    );
  }

  const fileBuffer = Buffer.from(await file.arrayBuffer());
  return {
    fileBuffer,
    fileName: file.name,
    patientId: parsed.data.patientId,
    category: parsed.data.category,
    status: parsed.data.status,
    notes: parsed.data.notes,
    attachedToDocType: parsed.data.attachedToDocType,
  };
}
