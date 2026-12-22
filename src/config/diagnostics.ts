import { AI_CONFIG } from './ai';
import { STORAGE_CONFIG } from './storage';

/**
 * Centralized Configuration for Dynamic Service Reports, InBody Dial H30 Capture,
 * Multimodal AI Extraction, Downstream Profile Sync, and Patient Upload Tokens.
 * Adheres strictly to Constitution Principle II (No Hardcoded Values).
 */
export const DIAGNOSTICS_CONFIG = {
  ai: {
    defaultProfileKey: AI_CONFIG.profileKeys.serviceReportsInbodyOcr,
    timeoutMs: 25_000,
    maxTransientRetries: AI_CONFIG.execution.defaultMaxTransientRetries,
    retryBackoffMs: AI_CONFIG.execution.retryBackoffMs,
    failFastHttpStatusCodes: [429, 400, 401, 403] as const,
  },
  upload: {
    allowedMimeTypes: STORAGE_CONFIG.ALLOWED_MIME_TYPES,
    maxFileSizeBytes: STORAGE_CONFIG.MAX_CLINICAL_FILE_SIZE_BYTES,
    defaultDocumentCategory: 'Lab Test / InBody' as const,
  },
  uploadTokens: {
    tokenByteLength: 32,
    ttlHours: 72,
    ttlSeconds: 72 * 3_600,
    maxUploads: 5,
    rateLimit: {
      windowMs: 60_000,
      maxAttemptsPerIp: 10,
    },
  },
  sync: {
    maxRetries: 3,
    retryBackoffMs: [1_000, 5_000, 15_000] as const,
    targetIds: {
      inbodyAssessments: 'inbody_assessments' as const,
      erpnextVitalSigns: 'erpnext_vital_signs' as const,
    },
  },
  inbody: {
    defaultServiceCode: 'SRV-INBODY-BASIC',
    defaultTemplateId: 'tpl-inbody-h30-basic',
    defaultServiceNameEn: 'InBody Basic Assessment',
    defaultServiceNameAr: 'تقييم مكونات الجسم (InBody الأساسي)',
    defaultStandalonePriceEgp: 250,
    defaultBundleIncludedSessions: 1,
    erpnextAccountKey: 'inbody' as const,
    formulas: {
      katchMcArdleBaseKcal: 370,
      katchMcArdleLbmMultiplier: 21.6,
      heightMetersThreshold: 3.0,
      bmiPrecisionDigits: 2,
      compositionPrecisionDigits: 2,
      displayPrecisionDigits: 1,
      percentScale: 100,
    },
    bounds: {
      weightKg: { min: 15, max: 400 },
      heightCm: { min: 50, max: 260 },
      bmi: { min: 10, max: 90 },
      smmKg: { min: 2, max: 120 },
      bfmKg: { min: 1, max: 250 },
      ffmKg: { min: 10, max: 200 },
      pbf: { min: 2, max: 75 },
      visceralFatLevel: { min: 1, max: 59 },
      bmrKcal: { min: 350, max: 6_000 },
      whr: { min: 0.4, max: 2.0 },
      inbodyScore: { min: 10, max: 130 },
      tbwLiters: { min: 5, max: 120 },
      proteinKg: { min: 1, max: 40 },
      mineralsKg: { min: 0.5, max: 15 },
      softLeanMassKg: { min: 5, max: 200 },
      legMuscleLevel: { min: 1, max: 20 },
      smmPercent: { min: 5, max: 70 },
    },
    h40: {
      serviceCode: 'SRV-INBODY-H40',
      templateId: 'tpl-inbody-h40-basic',
      nameEn: 'InBody H40 Comprehensive Assessment',
      nameAr: 'تقييم مكونات الجسم الشامل (InBody H40)',
      defaultStandalonePriceEgp: 250,
    },
    omronBf511: {
      model: 'OMRON_BF511' as const,
      serviceCode: 'SRV-INBODY-OMRON-BF511',
      templateId: 'tpl-omron-bf511',
      nameEn: 'Omron BF511 Body Composition Assessment',
      nameAr: 'تقييم مكونات الجسم (Omron BF511)',
      defaultStandalonePriceEgp: 250,
    },
  },
  pagination: {
    defaultPageSize: 25,
    maxPageSize: 100,
  },
  cacheTags: {
    serviceReports: 'service-reports',
    inbodyAssessments: 'inbody-assessments',
  },
  routes: {
    adminReportsList: '/admin/services/reports',
    adminReportReview: (reportId: string): string =>
      `/admin/services/reports/${encodeURIComponent(reportId)}/review`,
    patientBase: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId)}`,
    patientAppointments: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId)}?section=appointments`,
    patientDocuments: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId)}?section=documents`,
    patientVitals: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId)}?section=vitals`,
    patientInvoices: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId)}?section=invoices`,
    patientAudit: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId)}?section=audit`,
    patientAssessments: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId)}?section=assessments`,
    patientInBody: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId)}?section=inbody`,
    storageFileProxy: (fileId: string): string =>
      `/api/storage/files/${encodeURIComponent(fileId)}`,
  },
} as const;
