import 'server-only';
import { z } from 'zod';
import { STORAGE_CONFIG, type StorageStaffRole } from '@/config/storage';
import { STORAGE_COPY } from '@/copy/storage';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';
import { FileNotFoundError, StorageUpstreamError } from '../domain/storage.errors';

export const StoredFileMetadataSchema = z.object({
  name: z.string(),
  file_name: z.string(),
  file_url: z.string(),
  file_category: z.string().optional().nullable(),
  is_private: z.union([z.number(), z.boolean()]).optional(),
  custom_allow_download: z.union([z.number(), z.boolean()]).optional().default(0),
  attached_to_doctype: z.string().optional().nullable(),
  attached_to_name: z.string().optional().nullable(),
  file_size: z.number().optional().nullable(),
});

export type StoredFileMetadata = z.infer<typeof StoredFileMetadataSchema>;

export interface FileAccessActor {
  readonly userId?: string;
  readonly email: string;
  readonly role: string;
  readonly patientId?: string;
  readonly customerId?: string;
}

export type FileAccessPolicyDecision =
  | {
      readonly allowed: true;
      readonly mode: 'inline_view' | 'attachment_download';
    }
  | {
      readonly allowed: false;
      readonly code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'DOWNLOAD_DISABLED';
      readonly reason: string;
    };

/**
 * Type guard checking if a role string belongs to the configured clinical staff roles.
 */
export function isStorageStaffRole(role: string): role is StorageStaffRole {
  return (STORAGE_CONFIG.ACCESS.STAFF_ROLES as readonly string[]).includes(role);
}

/**
 * Fetches File metadata from ERPNext, classifying 404 separately from upstream/schema failures.
 */
export async function fetchStoredFileMetadata(
  fileId: string,
  revalidateSeconds: number = STORAGE_CONFIG.DEFAULTS.CACHE_REVALIDATE_SECONDS
): Promise<StoredFileMetadata> {
  try {
    return await erpnext.get<StoredFileMetadata>(
      `/api/resource/File/${encodeURIComponent(fileId)}`,
      StoredFileMetadataSchema,
      { revalidate: revalidateSeconds }
    );
  } catch (err) {
    if (err instanceof ERPNextApiError && err.status === 404) {
      throw new FileNotFoundError(`File "${fileId}" not found.`);
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new StorageUpstreamError(
      'ERPNextFileMetadata',
      `Failed to fetch metadata for file "${fileId}": ${detail}`,
      err instanceof ERPNextApiError ? err.status : undefined,
      err
    );
  }
}

/**
 * Evaluates RBAC, entity ownership, and download-governance flags for a stored File record.
 */
export function evaluateFileAccessPolicy(
  fileDoc: StoredFileMetadata,
  actor: FileAccessActor,
  action: 'view' | 'download'
): FileAccessPolicyDecision {
  if (!actor || !actor.role) {
    return {
      allowed: false,
      code: 'UNAUTHORIZED',
      reason: STORAGE_COPY.ar.accessReasons.unauthenticated,
    };
  }

  const isStaff = isStorageStaffRole(actor.role);
  const isOwnerPatient =
    actor.role === 'patient' &&
    Boolean(actor.patientId) &&
    fileDoc.attached_to_doctype === 'Patient' &&
    fileDoc.attached_to_name === actor.patientId;
  const isOwnerCustomer =
    Boolean(actor.customerId) &&
    fileDoc.attached_to_doctype === 'Customer' &&
    fileDoc.attached_to_name === actor.customerId;

  if (!isStaff && !isOwnerPatient && !isOwnerCustomer) {
    return {
      allowed: false,
      code: 'FORBIDDEN',
      reason: STORAGE_COPY.ar.accessReasons.forbidden,
    };
  }

  const allowDownload = Boolean(Number(fileDoc.custom_allow_download));
  if (action === 'download' && !allowDownload && !isStaff) {
    return {
      allowed: false,
      code: 'DOWNLOAD_DISABLED',
      reason: STORAGE_COPY.ar.accessReasons.downloadDisabled,
    };
  }

  return {
    allowed: true,
    mode: action === 'download' ? 'attachment_download' : 'inline_view',
  };
}
