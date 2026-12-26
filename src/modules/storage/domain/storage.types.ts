import { z } from 'zod';
import {
  STORAGE_CONFIG,
  type AllowedMimeType,
  type AttachedDocType,
  type DocumentCategory,
  type DocumentLifecycleStatus,
  type DocumentSource,
  type StorageActorRole,
  type StorageProviderKey,
  type StorageStaffRole,
} from '@/config/storage';

export const StorageProviderKeySchema = z.enum(STORAGE_CONFIG.PROVIDERS);
export const DocumentCategorySchema = z.enum(STORAGE_CONFIG.CATEGORIES);
export const DocumentSourceSchema = z.enum(STORAGE_CONFIG.DOCUMENT_SOURCES);
export const PatientSelfServiceCategorySchema = z.enum(
  STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES
);
export const DocumentLifecycleStatusSchema = z.enum(STORAGE_CONFIG.LIFECYCLE_STATUSES);
export const AllowedMimeTypeSchema = z.enum(STORAGE_CONFIG.ALLOWED_MIME_TYPES);
export const AttachedDocTypeSchema = z.enum(STORAGE_CONFIG.ALLOWED_ATTACHED_DOCTYPES);
export const StorageStaffRoleSchema = z.enum(STORAGE_CONFIG.ACCESS.STAFF_ROLES);
export const StorageActorRoleSchema = z.enum(STORAGE_CONFIG.ACCESS.ALL_ACTOR_ROLES);

export type {
  AllowedMimeType,
  AttachedDocType,
  DocumentCategory,
  DocumentLifecycleStatus,
  DocumentSource,
  StorageActorRole,
  StorageProviderKey,
  StorageStaffRole,
};

export interface ClinicalDocument {
  id: string; // ERPNext File name (hash ID, e.g. "a9f82d1b0c")
  fileName: string; // Sanitized display name (e.g. "InBody_Report_2026_11.pdf")
  fileUrl: string; // Internal storage URL (e.g. "/private/files/InBody_Report_2026_11.pdf")
  downloadProxyUrl: string; // Authenticated proxy URL (e.g. "/api/storage/files/a9f82d1b0c?action=download")
  viewProxyUrl: string; // Inline view proxy URL (e.g. "/api/storage/files/a9f82d1b0c?action=view")
  fileCategory: DocumentCategory;
  documentSource: DocumentSource;
  fileSize: number; // In bytes
  mimeType: string; // Validated MIME type
  isPrivate: boolean; // Must always be true for patient records
  attachedToDocType: AttachedDocType;
  patientId: string; // Target entity ID (e.g. "PAT-2026-00042")
  patientName?: string;
  uploadedBy: {
    userId: string;
    email: string;
    role: StorageActorRole;
  };
  status: DocumentLifecycleStatus;
  reviewNotes?: string;
  creation: string; // ISO 8601
  modified: string; // ISO 8601
}

export const UploadFileMetadataSchema = z.object({
  patientId: z.string().trim().min(3).max(64),
  category: DocumentCategorySchema.default(STORAGE_CONFIG.DEFAULTS.CATEGORY),
  status: DocumentLifecycleStatusSchema.default(STORAGE_CONFIG.DEFAULTS.STATUS),
  notes: z.string().trim().max(500).optional(),
  attachedToDocType: AttachedDocTypeSchema.default(STORAGE_CONFIG.DEFAULTS.ATTACHED_TO_DOCTYPE),
});
export type UploadFileMetadata = z.infer<typeof UploadFileMetadataSchema>;

export const DocumentFilterSchema = z.object({
  patientId: z.string().optional(),
  category: DocumentCategorySchema.optional(),
  status: DocumentLifecycleStatusSchema.optional(),
  limit: z.number().int().min(1).max(100).default(STORAGE_CONFIG.DEFAULTS.VAULT_PAGE_LIMIT),
  page: z.number().int().min(1).default(1),
});
export type DocumentFilter = z.infer<typeof DocumentFilterSchema>;
