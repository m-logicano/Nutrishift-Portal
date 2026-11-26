import { STORAGE_CONFIG } from './storage';

/**
 * Structural Configuration for the Dynamic Clinical Labs & Investigations Platform.
 * Adheres strictly to Constitution Principle II (No Hardcoded Values):
 * Catalog items, analytes, reference ranges, aliases, panels, and AI models
 * are stored dynamically in MariaDB/Marely HMS — never hardcoded in static arrays.
 */

export const INVESTIGATION_DOMAINS = ['laboratory', 'imaging', 'other'] as const;
export type InvestigationDomain = (typeof INVESTIGATION_DOMAINS)[number];

export const INVESTIGATION_RESULT_STRUCTURES = ['single', 'compound', 'descriptive'] as const;
export type InvestigationResultStructure = (typeof INVESTIGATION_RESULT_STRUCTURES)[number];

export const ANALYTE_SCALAR_KINDS = [
  'integer',
  'decimal',
  'percentage',
  'ratio',
  'qualitative_enum',
  'text',
] as const;
export type AnalyteScalarKind = (typeof ANALYTE_SCALAR_KINDS)[number];

export const ABNORMAL_FLAGS = [
  'normal',
  'low',
  'high',
  'critical',
  'unevaluated',
  'unit_mismatch',
] as const;
export type AbnormalFlag = (typeof ABNORMAL_FLAGS)[number];

export const ORDER_URGENCIES = ['routine', 'urgent', 'stat'] as const;
export type OrderUrgency = (typeof ORDER_URGENCIES)[number];

export const ORDER_STATUSES = [
  'ordered',
  'awaiting_document',
  'document_uploaded',
  'in_review',
  'completed',
  'cancelled',
] as const;
export type InvestigationOrderStatus = (typeof ORDER_STATUSES)[number];

export const RESULT_STATUSES = [
  'awaiting_document',
  'preliminary',
  'extraction_failed',
  'final',
  'amended',
  'cancelled',
] as const;
export type InvestigationResultStatus = (typeof RESULT_STATUSES)[number];

export const INVESTIGATIONS_CONFIG = {
  orderNumberPrefix: 'INV' as const,
  matching: {
    autoMatchConfidenceThreshold: 0.75,
    ambiguityGapThreshold: 0.04,
    minContainsTokenLength: 3,
    maxCandidateMatches: 3,
    containerHeaderKeywords: [
      'profile',
      'panel',
      'function tests',
      'function test',
      'workup',
      'screening',
    ] as const,
  },
  upload: {
    allowedMimeTypes: STORAGE_CONFIG.ALLOWED_MIME_TYPES,
    maxFileSizeBytes: STORAGE_CONFIG.MAX_CLINICAL_FILE_SIZE_BYTES,
    maxFilesPerUploadBatch: 10,
    domainDocumentCategories: {
      laboratory: 'Lab Test / InBody',
      imaging: 'Radiology & Scans',
      other: 'General Document',
    } as const,
  },
  uploadTokens: {
    redisKeyPrefix: 'upload_token:',
    webhookSlug: 'investigation-patient-upload' as const,
    tokenByteLength: 32,
    defaultTtlHours: 72,
    defaultMaxUploads: 5,
    rateLimitKeyPrefix: 'upload_portal_ip:',
    rateLimitWindowSeconds: 60,
    rateLimitMaxAttemptsPerIp: 15,
  },
  ai: {
    defaultProfileKey: 'clinical_investigations_default' as const,
    defaultProvider: 'google_gemini' as const,
    defaultTimeoutMs: 35_000,
    defaultMaxTransientRetries: 2,
    defaultTemperature: 0.1,
    envFallbackModelKey: 'GEMINI_INVESTIGATIONS_MODEL' as const,
    defaultFallbackModelName: 'gemini-2.5-flash' as const,
  },
  ehrSync: {
    labDoctype: 'Lab Test' as const,
    procedureDoctype: 'Clinical Procedure' as const,
    labNamingSeries: 'HLC-LAB-.YYYY.-' as const,
    procedureNamingSeries: 'HLC-CPR-.YYYY.-' as const,
    portalResultIdCustomField: 'custom_portal_result_id' as const,
    performingCenterCustomField: 'custom_performing_center' as const,
    defaultDepartmentLab: 'Laboratory' as const,
    defaultDepartmentRadiology: 'Radiology' as const,
  },
  pagination: {
    defaultPageSize: 25,
    maxPageSize: 100,
    maxTrendPointsPerAnalyte: 200,
  },
  viewModeStorageKey: 'nutrishift_patient_investigations_view_mode' as const,
  cacheTags: {
    catalog: 'investigations-catalog',
    orders: 'investigations-orders',
    results: 'investigations-results',
    observations: 'investigations-observations',
  },
  routes: {
    queue: '/admin/investigations',
    catalog: '/admin/investigations/catalog',
    orderDetail: (orderId: string): string =>
      `/admin/investigations/orders/${encodeURIComponent(orderId)}`,
    resultReview: (resultId: string): string =>
      `/admin/investigations/results/${encodeURIComponent(resultId)}/review`,
    patientInvestigationsSection: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId)}?section=investigations`,
    publicUploadPortal: (rawToken: string): string =>
      `/upload/${encodeURIComponent(rawToken)}`,
  },
  api: {
    catalog: '/api/admin/investigations/catalog',
    trends: '/api/admin/investigations/trends',
    patientSummary: (patientId: string): string =>
      `/api/admin/investigations/patients/${encodeURIComponent(patientId)}/summary`,
    publicUpload: (rawToken: string): string =>
      `/api/upload/${encodeURIComponent(rawToken)}`,
  },
} as const;
