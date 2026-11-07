import { z } from 'zod';
import { STORAGE_CONFIG } from '@/config/storage';

export const DocumentCategorySchema = z.enum(STORAGE_CONFIG.CATEGORIES);
export type DocumentCategory = z.infer<typeof DocumentCategorySchema>;

export const DocumentLifecycleStatusSchema = z.enum(STORAGE_CONFIG.LIFECYCLE_STATUSES);
export type DocumentLifecycleStatus = z.infer<typeof DocumentLifecycleStatusSchema>;

export const AllowedMimeTypeSchema = z.enum(STORAGE_CONFIG.ALLOWED_MIME_TYPES);
export type AllowedMimeType = z.infer<typeof AllowedMimeTypeSchema>;

export interface ClinicalDocument {
  id: string; // ERPNext File name (hash ID, e.g. "a9f82d1b0c")
  fileName: string; // Sanitized display name (e.g. "InBody_Report_2026_11.pdf")
  fileUrl: string; // Internal storage URL (e.g. "/private/files/InBody_Report_2026_11.pdf")
  downloadProxyUrl: string; // Authenticated proxy URL (e.g. "/api/storage/files/a9f82d1b0c?action=download")
  viewProxyUrl: string; // Inline view proxy URL (e.g. "/api/storage/files/a9f82d1b0c?action=view")
  fileCategory: DocumentCategory;
  fileSize: number; // In bytes
  mimeType: string; // Validated MIME type
  isPrivate: boolean; // Must always be true for patient records
  attachedToDocType: 'Patient';
  patientId: string; // e.g. "PAT-2026-00042"
  patientName?: string;
  uploadedBy: {
    userId: string;
    email: string;
    role: 'patient' | 'doctor' | 'dietitian' | 'receptionist' | 'admin' | 'system';
  };
  status: DocumentLifecycleStatus;
  reviewNotes?: string;
  creation: string; // ISO 8601
  modified: string; // ISO 8601
}

export const UploadFileMetadataSchema = z.object({
  patientId: z.string().min(3).max(64),
  category: DocumentCategorySchema.default('Diet Plan'),
  status: DocumentLifecycleStatusSchema.default('approved'),
  notes: z.string().max(500).optional(),
});
export type UploadFileMetadata = z.infer<typeof UploadFileMetadataSchema>;

export const DocumentFilterSchema = z.object({
  patientId: z.string().optional(),
  category: DocumentCategorySchema.optional(),
  status: DocumentLifecycleStatusSchema.optional(),
  limit: z.number().int().min(1).max(100).default(50),
  page: z.number().int().min(1).default(1),
});
export type DocumentFilter = z.infer<typeof DocumentFilterSchema>;
