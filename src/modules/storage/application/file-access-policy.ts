import 'server-only';
import { STORAGE_CONFIG, type StorageStaffRole } from '@/config/storage';
import { STORAGE_COPY } from '@/copy/storage';
import {
  clinicalDocumentRepository,
  StoredFileMetadataRecordSchema,
  type StoredFileMetadataRecord,
} from '../infrastructure/erpnext-clinical-document.repository';

export const StoredFileMetadataSchema = StoredFileMetadataRecordSchema;
export type StoredFileMetadata = StoredFileMetadataRecord;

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
 * Fetches File metadata via the unified clinical document repository.
 */
export async function fetchStoredFileMetadata(
  fileId: string,
  revalidateSeconds: number = STORAGE_CONFIG.DEFAULTS.CACHE_REVALIDATE_SECONDS
): Promise<StoredFileMetadata> {
  return clinicalDocumentRepository.findById(fileId, revalidateSeconds);
}

function isRestrictedFromNonStaff(fileDoc: StoredFileMetadata): boolean {
  const status = (fileDoc.custom_document_status ?? '').trim();
  if (status === 'rejected' || status === 'archived') {
    return true;
  }
  const source = (fileDoc.custom_document_source ?? '').trim();
  return source === 'clinic' && status === 'pending_review';
}

/**
 * Evaluates RBAC, entity ownership, lifecycle/origin visibility, and download governance.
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

  if (!isStaff && isRestrictedFromNonStaff(fileDoc)) {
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
