/**
 * Storage and Document Management Configuration
 * Centralized constants and limits (Engineering Principles §2: No Hardcoded Values)
 */

export const STORAGE_CONFIG = {
  // Supported storage adapter registry keys
  PROVIDERS: ['erpnext', 'local'] as const,
  DEFAULT_PROVIDER: 'erpnext' as const,

  // File size limits in bytes
  MAX_CLINICAL_FILE_SIZE_BYTES: 25 * 1024 * 1024, // 25 MB
  MAX_IMAGE_FILE_SIZE_BYTES: 15 * 1024 * 1024, // 15 MB
  DEFAULT_MAX_FILE_SIZE_BYTES: 25 * 1024 * 1024,
  // +1 MB headroom for multipart/form-data boundaries & headers in Next.js Server Actions / Proxy
  NEXT_BODY_SIZE_LIMIT_BYTES: 26 * 1024 * 1024,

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

  // Canonical attached target DocTypes
  ALLOWED_ATTACHED_DOCTYPES: ['Patient', 'Customer'] as const,

  // Role and actor configuration
  ACCESS: {
    STAFF_ROLES: ['admin', 'receptionist', 'doctor', 'dietitian'] as const,
    AUTH_STAFF_ROLES: ['admin', 'receptionist', 'dietitian'] as const,
    ALL_ACTOR_ROLES: ['patient', 'doctor', 'dietitian', 'receptionist', 'admin', 'system'] as const,
  },

  // Domain defaults
  DEFAULTS: {
    CATEGORY: 'Diet Plan' as const,
    STATUS: 'approved' as const,
    PATIENT_SELF_SERVICE_CATEGORY: 'Lab Test / InBody' as const,
    PATIENT_SELF_SERVICE_STATUS: 'pending_review' as const,
    ATTACHED_TO_DOCTYPE: 'Patient' as const,
    CACHE_REVALIDATE_SECONDS: 60,
    PATIENT_FILES_CACHE_SECONDS: 300,
    VAULT_PAGE_LIMIT: 50,
    PATIENT_FILES_LIMIT: 200,
    MAX_BATCH_UPLOAD_FILES: 10,
  },

  // Filename sanitization constants
  FILENAME: {
    DEFAULT_NAME: 'document.pdf',
    DEFAULT_EXTENSION: '.pdf',
    FALLBACK_BASE_NAME: 'doc',
    MAX_BASE_LENGTH: 40,
    RANDOM_BYTES: 4,
  },

  // ERPNext integration settings
  ERPNEXT: {
    DEFAULT_FOLDER: 'Home/Attachments',
    ATTACHED_TO_DOCTYPE: 'Patient' as const,
    IS_PRIVATE: 1 as const, // Strict HIPAA/GDPR isolation
    REQUEST_TIMEOUT_MS: 30_000, // 30s timeout for binary upload/stream I/O
    FALLBACK_MIME_TYPE: 'application/octet-stream',
  },

  // Remote webhook document fetch limits
  REMOTE_FETCH: {
    TIMEOUT_MS: 15_000, // 15s timeout for external diet-plan PDF/image download
  },

  // Proxy route configuration
  PROXY: {
    CACHE_MAX_AGE_SECONDS: 60,
    CSP_HEADER: "default-src 'none'; sandbox allow-scripts",
  },
} as const;

export type StorageProviderKey = (typeof STORAGE_CONFIG.PROVIDERS)[number];
export type AllowedMimeType = (typeof STORAGE_CONFIG.ALLOWED_MIME_TYPES)[number];
export type DocumentCategory = (typeof STORAGE_CONFIG.CATEGORIES)[number];
export type DocumentLifecycleStatus = (typeof STORAGE_CONFIG.LIFECYCLE_STATUSES)[number];
export type AttachedDocType = (typeof STORAGE_CONFIG.ALLOWED_ATTACHED_DOCTYPES)[number];
export type StorageStaffRole = (typeof STORAGE_CONFIG.ACCESS.STAFF_ROLES)[number];
export type StorageActorRole = (typeof STORAGE_CONFIG.ACCESS.ALL_ACTOR_ROLES)[number];
