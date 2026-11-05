/**
 * Storage & File Management API Contracts
 * Defines the HTTP interface specifications for storage operations.
 */

export interface FileUploadApiResponse {
  success: boolean;
  documentId: string;
  fileName: string;
  fileCategory: string;
  fileSize: number;
  mimeType: string;
  isPrivate: boolean;
  status: 'pending_review' | 'approved' | 'rejected';
  proxyUrl: string;
}

export interface FileUploadApiError {
  success: false;
  error: string;
  code:
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'FILE_TOO_LARGE'
    | 'INVALID_MIME_TYPE'
    | 'CORRUPTED_FILE'
    | 'UPSTREAM_STORAGE_ERROR';
}

/**
 * Route: POST /api/storage/upload
 * Content-Type: multipart/form-data
 * Form fields:
 * - file: Binary file blob
 * - patientId: string
 * - category: 'Diet Plan' | 'Lab Test / InBody' | 'Radiology & Scans' | 'Prescription' | 'General Document'
 * - status?: 'approved' | 'pending_review'
 */
export type UploadApiContract = (
  formData: FormData
) => Promise<FileUploadApiResponse | FileUploadApiError>;

/**
 * Route: GET /api/storage/files/[fileId]?action=view|download
 * Response: Streamed binary body with headers:
 * - Content-Type: [MIME]
 * - Content-Disposition: inline | attachment; filename="..."
 * - X-Content-Type-Options: nosniff
 * - Content-Security-Policy: default-src 'none'; sandbox
 */
export interface FileProxyQuery {
  fileId: string;
  action?: 'view' | 'download';
}
