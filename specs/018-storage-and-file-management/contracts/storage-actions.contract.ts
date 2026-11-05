/**
 * Storage & File Management Server Action Contracts
 */

export type DocumentCategory =
  | 'Diet Plan'
  | 'Lab Test / InBody'
  | 'Radiology & Scans'
  | 'Prescription'
  | 'General Document';

export type DocumentLifecycleStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export interface ClinicalDocument {
  id: string;
  patientId: string;
  category: DocumentCategory;
  fileName: string;
  fileSize: number;
  mimeType: string;
  status: DocumentLifecycleStatus;
  proxyUrl: string;
  uploadedAt: string;
  notes?: string;
}

export interface UploadDocumentActionResult {
  success: boolean;
  document?: ClinicalDocument;
  error?: string;
}

export interface ApproveDocumentActionResult {
  success: boolean;
  documentId: string;
  patientId: string;
  newStatus: 'approved' | 'rejected';
  error?: string;
}

export interface ListDocumentsActionResult {
  success: boolean;
  documents: ClinicalDocument[];
  total: number;
  error?: string;
}

/**
 * Server Action interface for Staff/Patient File Upload
 */
export type UploadDocumentActionFn = (
  formData: FormData
) => Promise<UploadDocumentActionResult>;

/**
 * Server Action interface for Approving/Rejecting Documents
 */
export type UpdateDocumentStatusActionFn = (
  documentId: string,
  patientId: string,
  status: 'approved' | 'rejected',
  notes?: string
) => Promise<ApproveDocumentActionResult>;
