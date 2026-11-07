/**
 * Storage and Document Management Configuration
 * Centralized constants and limits (Constitution Principle II: No Hardcoded Values)
 */

export const STORAGE_CONFIG = {
  // File size limits in bytes
  MAX_CLINICAL_FILE_SIZE_BYTES: 25 * 1024 * 1024, // 25 MB
  MAX_IMAGE_FILE_SIZE_BYTES: 15 * 1024 * 1024, // 15 MB
  DEFAULT_MAX_FILE_SIZE_BYTES: 25 * 1024 * 1024,

  // Allowed MIME types
  ALLOWED_MIME_TYPES: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
  ] as const,

  // Allowed file extensions
  ALLOWED_EXTENSIONS: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'] as const,

  // Canonical clinical document categories
  CATEGORIES: [
    'Diet Plan',
    'Lab Test / InBody',
    'Radiology & Scans',
    'Prescription',
    'General Document',
  ] as const,

  // Document lifecycle states
  LIFECYCLE_STATUSES: [
    'pending_review',
    'approved',
    'rejected',
    'archived',
  ] as const,

  // ERPNext integration defaults
  ERPNEXT: {
    DEFAULT_FOLDER: 'Home/Attachments',
    ATTACHED_TO_DOCTYPE: 'Patient',
    IS_PRIVATE: 1 as const, // Strict HIPAA/GDPR isolation
  },

  // Proxy route configuration
  PROXY: {
    CACHE_MAX_AGE_SECONDS: 60,
    CSP_HEADER: "default-src 'none'; sandbox allow-scripts",
  },
} as const;

export type AllowedMimeType = (typeof STORAGE_CONFIG.ALLOWED_MIME_TYPES)[number];
export type DocumentCategory = (typeof STORAGE_CONFIG.CATEGORIES)[number];
export type DocumentLifecycleStatus = (typeof STORAGE_CONFIG.LIFECYCLE_STATUSES)[number];
