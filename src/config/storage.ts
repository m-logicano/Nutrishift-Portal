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

  // Image-only MIME types and extensions (used by photo categories)
  IMAGE_MIME_TYPES: ['image/jpeg', 'image/png', 'image/webp'] as const,
  IMAGE_EXTENSIONS: ['.jpg', '.jpeg', '.png', '.webp'] as const,

  // Allowed file extensions
  ALLOWED_EXTENSIONS: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'] as const,

  // Canonical clinical document categories
  CATEGORIES: [
    'Diet Plan',
    'Lab Test / InBody',
    'Radiology & Scans',
    'Prescription',
    'General Document',
    'Follow-up Personal Photos',
  ] as const,

  // Canonical document origin / direction (who uploaded the file)
  DOCUMENT_SOURCES: ['clinic', 'patient'] as const,

  // Categories available to patients for self-service portal uploads
  PATIENT_SELF_SERVICE_CATEGORIES: [
    'Lab Test / InBody',
    'Radiology & Scans',
    'Follow-up Personal Photos',
    'Prescription',
    'General Document',
  ] as const,

  // Categories restricted strictly to image files
  IMAGE_ONLY_CATEGORIES: ['Follow-up Personal Photos'] as const,

  MIME_TO_EXTENSION: {
    'application/pdf': '.pdf',
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  } as const,

  MIME_ALLOWED_EXTENSIONS: {
    'application/pdf': ['.pdf'],
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'image/webp': ['.webp'],
  } as const,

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
    STAFF_ROLES: ['admin', 'clinic_manager', 'receptionist', 'doctor', 'dietitian', 'nurse', 'accountant'] as const,
    AUTH_STAFF_ROLES: ['admin', 'clinic_manager', 'receptionist', 'dietitian', 'nurse', 'accountant'] as const,
    ALL_ACTOR_ROLES: ['patient', 'doctor', 'dietitian', 'receptionist', 'nurse', 'accountant', 'clinic_manager', 'admin', 'system'] as const,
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
    MAX_DISPLAY_TITLE_LENGTH: 120,
    MAX_NOTES_LENGTH: 500,
    RANDOM_BYTES: 4,
  },

  // ERPNext integration settings
  ERPNEXT: {
    DEFAULT_FOLDER: 'Home/Attachments',
    ATTACHED_TO_DOCTYPE: 'Patient' as const,
    IS_PRIVATE: 1 as const, // Strict HIPAA/GDPR isolation
    REQUEST_TIMEOUT_MS: 30_000, // 30s timeout for quick metadata/delete API calls
    UPLOAD_TIMEOUT_BASE_MS: 60_000, // 60s base timeout for binary uploads
    UPLOAD_TIMEOUT_PER_MB_MS: 6_000, // +6s per MB (8 MB => 108s, 25 MB => 210s)
    UPLOAD_TIMEOUT_MAX_MS: 225_000, // 225s cap (15s headroom under 240s route maxDuration)
    STREAM_TIMEOUT_MS: 120_000, // 120s timeout for binary download/view streams
    ROUTE_MAX_DURATION_SECONDS: 240, // Must match static `export const maxDuration = 240` on upload routes/pages
    FALLBACK_MIME_TYPE: 'application/octet-stream',
    // Verified standard + provisioned fields only (Rule 14: never project unprovisioned custom_allow_download)
    FILE_PROJECTION_FIELDS: [
      'name',
      'file_name',
      'file_url',
      'file_category',
      'custom_document_status',
      'custom_document_source',
      'custom_uploaded_by',
      'custom_upload_notes',
      'attached_to_doctype',
      'attached_to_name',
      'file_size',
      'owner',
      'creation',
    ] as const,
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

  // Direct camera capture settings for image-only categories
  CAMERA: {
    JPEG_QUALITY: 0.9,
    MAX_DIMENSION_PX: 1920,
    IDEAL_WIDTH_PX: 1920,
    IDEAL_HEIGHT_PX: 1080,
    DEFAULT_FACING_MODE: 'environment' as const,
    FACING_MODES: ['environment', 'user'] as const,
    INPUT_MODES: ['upload', 'camera'] as const,
    OUTPUT_MIME_TYPE: 'image/jpeg' as const,
    OUTPUT_EXTENSION: '.jpg' as const,
    FILENAME_PREFIX: 'follow-up-photo',
  },
} as const;

export type StorageProviderKey = (typeof STORAGE_CONFIG.PROVIDERS)[number];
export type AllowedMimeType = (typeof STORAGE_CONFIG.ALLOWED_MIME_TYPES)[number];
export type DocumentCategory = (typeof STORAGE_CONFIG.CATEGORIES)[number];
export type DocumentCategoryBucket = DocumentCategory | 'uncategorized';
export type DocumentSource = (typeof STORAGE_CONFIG.DOCUMENT_SOURCES)[number];
export type DocumentLifecycleStatus = (typeof STORAGE_CONFIG.LIFECYCLE_STATUSES)[number];
export type AttachedDocType = (typeof STORAGE_CONFIG.ALLOWED_ATTACHED_DOCTYPES)[number];
export type StorageStaffRole = (typeof STORAGE_CONFIG.ACCESS.STAFF_ROLES)[number];
export type StorageActorRole = (typeof STORAGE_CONFIG.ACCESS.ALL_ACTOR_ROLES)[number];
export type CameraFacingMode = (typeof STORAGE_CONFIG.CAMERA.FACING_MODES)[number];
export type PhotoInputMode = (typeof STORAGE_CONFIG.CAMERA.INPUT_MODES)[number];

const BYTES_PER_MB = 1024 * 1024;

/**
 * Computes a size-scaled timeout (ms) for binary file uploads to ERPNext,
 * bounded between UPLOAD_TIMEOUT_BASE_MS and UPLOAD_TIMEOUT_MAX_MS.
 */
export function computeUploadTimeoutMs(fileSizeBytes: number): number {
  const safeBytes = Number.isFinite(fileSizeBytes) && fileSizeBytes > 0 ? fileSizeBytes : 0;
  const sizeMb = Math.ceil(safeBytes / BYTES_PER_MB);
  const scaled =
    STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_BASE_MS +
    sizeMb * STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_PER_MB_MS;
  return Math.min(scaled, STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_MAX_MS);
}

/**
 * Returns true if the given document category only allows image files (JPEG, PNG, WebP).
 */
export function isImageOnlyDocumentCategory(category: string | null | undefined): boolean {
  if (!category) return false;
  return (STORAGE_CONFIG.IMAGE_ONLY_CATEGORIES as readonly string[]).includes(category.trim());
}

/**
 * Returns true if the filename or extension represents an allowed image format.
 */
export function isImageFileName(fileNameOrExt: string | null | undefined): boolean {
  if (!fileNameOrExt) return false;
  const normalized = fileNameOrExt.trim().toLowerCase();
  return STORAGE_CONFIG.IMAGE_EXTENSIONS.some((ext) => normalized.endsWith(ext));
}

/**
 * Returns true if the given filename's extension matches the detected MIME type.
 * If the filename has no extension, returns true (caller should derive extension from MIME).
 */
export function isExtensionMatchingMime(
  fileName: string,
  mimeType: AllowedMimeType
): boolean {
  const dotIdx = fileName.trim().lastIndexOf('.');
  if (dotIdx <= 0) return true;
  const ext = fileName.trim().slice(dotIdx).toLowerCase();
  const validExts: readonly string[] = STORAGE_CONFIG.MIME_ALLOWED_EXTENSIONS[mimeType];
  return validExts.includes(ext);
}

/**
 * Appends the canonical extension for the detected MIME type when the filename has none.
 */
export function ensureFileNameExtensionFromMime(
  fileName: string,
  mimeType: AllowedMimeType
): string {
  const trimmed = fileName.trim();
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < trimmed.length - 1) {
    return trimmed;
  }
  return `${trimmed}${STORAGE_CONFIG.MIME_TO_EXTENSION[mimeType]}`;
}

/**
 * Resolves a raw ERPNext file_category string to a canonical DocumentCategory or 'uncategorized'.
 * Never infers categories from filenames.
 */
export function resolveDocumentCategoryBucket(
  rawCategory: string | null | undefined
): DocumentCategoryBucket {
  const trimmed = (rawCategory ?? '').trim();
  if ((STORAGE_CONFIG.CATEGORIES as readonly string[]).includes(trimmed)) {
    return trimmed as DocumentCategory;
  }
  return 'uncategorized';
}

/**
 * Returns true if the given category is permitted for patient self-service uploads.
 */
export function isPatientSelfServiceCategory(
  category: string | null | undefined
): category is (typeof STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES)[number] {
  if (!category) return false;
  return (STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES as readonly string[]).includes(
    category.trim()
  );
}

/**
 * Derives canonical document origin strictly from server-verified actor role.
 */
export function deriveDocumentSourceFromActorRole(role: StorageActorRole): DocumentSource {
  return role === 'patient' ? 'patient' : 'clinic';
}

/**
 * Ensures all canonical STORAGE_CONFIG.CATEGORIES are included alongside any clinic defaults.
 */
export function mergeCanonicalDocumentCategories(
  configured: readonly string[]
): DocumentCategory[] {
  const canonicalSet = new Set<string>(STORAGE_CONFIG.CATEGORIES);
  const validConfigured = configured.filter((cat): cat is DocumentCategory => canonicalSet.has(cat));
  return Array.from(new Set<DocumentCategory>([...validConfigured, ...STORAGE_CONFIG.CATEGORIES]));
}
