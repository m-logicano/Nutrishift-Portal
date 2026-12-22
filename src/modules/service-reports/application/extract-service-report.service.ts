import { z } from 'zod';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { logAudit } from '@/lib/audit/logger';
import { getPatientVitalSigns } from '@/lib/erpnext/services';
import type { VitalSignsDoc } from '@/lib/erpnext/types';
import { detectMimeTypeFromBuffer } from '@/lib/storage/magic-bytes';
import {
  structuredExtractor,
  type ExtractedFieldEnvelope,
  type IStructuredExtractor,
  type StructuredExtractionResult,
} from '@/modules/ai/structured-extractor';
import { uploadDocumentService } from '@/modules/storage/application/upload-document.service';
import type { ClinicalDocument } from '@/modules/storage/domain/storage.types';
import { deriveH30LcdBodyComposition } from '../domain/formulas/body-composition.calc';
import type { ServiceReportRecord } from '../domain/service-report.types';
import {
  serviceReportRepository,
  type IServiceReportRepository,
} from '../infrastructure/service-report.repo';
import {
  InBodyH30LcdInputSchema,
  type InBodyH30LcdInput,
} from '../templates/inbody-h30-basic.template';
import { ensureServiceReportTemplatesRegistered } from '../templates/register-templates';
import { serviceReportTemplateRegistry } from '../templates/template-registry';

export interface ExtractServiceReportActor {
  readonly userId: string;
  readonly email: string;
  readonly role: string;
}

export interface ExtractServiceReportDeps {
  readonly repo?: IServiceReportRepository;
  readonly extractor?: IStructuredExtractor;
  readonly uploadDocument?: (input: {
    fileBuffer: Buffer;
    fileName: string;
    patientId: string;
    category: ClinicalDocument['fileCategory'];
    status: 'pending_review';
    actor: {
      userId: string;
      email: string;
      role: 'patient' | 'doctor' | 'dietitian' | 'receptionist' | 'admin' | 'system';
    };
  }) => Promise<ClinicalDocument>;
  readonly getVitals?: (patientId: string) => Promise<VitalSignsDoc[]>;
  readonly writeAudit?: typeof logAudit;
}

function mapRoleForStorage(
  role: string
): 'patient' | 'doctor' | 'dietitian' | 'receptionist' | 'admin' | 'system' {
  const allowed = ['patient', 'doctor', 'dietitian', 'receptionist', 'admin', 'system'] as const;
  if ((allowed as readonly string[]).includes(role)) {
    return role as (typeof allowed)[number];
  }
  return 'admin';
}

function mapFieldsToDraftValues(
  fields: Record<string, ExtractedFieldEnvelope>
): Record<string, unknown> {
  const draft: Record<string, unknown> = {};
  for (const [key, envelope] of Object.entries(fields)) {
    draft[key] = envelope.value ?? null;
  }
  return draft;
}

async function requireReportAndTemplate(
  reportId: string,
  repo: IServiceReportRepository
) {
  ensureServiceReportTemplatesRegistered();
  const report = await repo.findById(reportId);
  if (!report) {
    throw new Error(`ServiceReport "${reportId}" not found.`);
  }
  const template = serviceReportTemplateRegistry.getByTemplateId(report.templateId);
  return { report, template };
}

async function resolvePatientHeightCm(
  patientId: string,
  overrideHeightCm: number | null | undefined,
  getVitals: (id: string) => Promise<VitalSignsDoc[]>
): Promise<number | null> {
  if (typeof overrideHeightCm === 'number' && Number.isFinite(overrideHeightCm) && overrideHeightCm > 0) {
    return overrideHeightCm;
  }
  const history = await getVitals(patientId);
  const threshold = DIAGNOSTICS_CONFIG.inbody.formulas.heightMetersThreshold;
  for (const entry of history) {
    if (typeof entry.height === 'number' && Number.isFinite(entry.height) && entry.height > 0) {
      return entry.height <= threshold ? Math.round(entry.height * 100) : entry.height;
    }
  }
  return null;
}

/**
 * Path A: Stores an uploaded InBody scan/PDF and executes schema-driven Gemini AI OCR extraction.
 */
export async function uploadReportDocumentAndExtract(
  params: {
    reportId: string;
    expectedVersion: number;
    fileBuffer: Buffer;
    fileName: string;
    tenantId: string;
    profileKey?: string;
  },
  actor: ExtractServiceReportActor,
  deps: ExtractServiceReportDeps = {}
): Promise<{
  report: ServiceReportRecord;
  extractionResult: StructuredExtractionResult<Record<string, unknown>>;
}> {
  const repo = deps.repo ?? serviceReportRepository;
  const extractor = deps.extractor ?? structuredExtractor;
  const writeAudit = deps.writeAudit ?? logAudit;
  const uploadDoc =
    deps.uploadDocument ??
    ((args) => uploadDocumentService({ ...args }));

  const { report, template } = await requireReportAndTemplate(params.reportId, repo);
  const mimeType = detectMimeTypeFromBuffer(params.fileBuffer);
  const storedDoc = await uploadDoc({
    fileBuffer: params.fileBuffer,
    fileName: params.fileName,
    patientId: report.patientId,
    category: template.documentCategory,
    status: 'pending_review',
    actor: {
      userId: actor.userId,
      email: actor.email,
      role: mapRoleForStorage(actor.role),
    },
  });

  const extractionResult = await extractor.extract({
    fileBuffer: params.fileBuffer,
    mimeType,
    fieldDescriptors: template.fields,
    responseSchema: template.extractionSchema as z.ZodType<Record<string, unknown>>,
    supplementaryHint: template.supplementaryExtractionHint,
    tenantId: params.tenantId,
    actorUserId: actor.userId,
    profileKey: params.profileKey ?? DIAGNOSTICS_CONFIG.ai.defaultProfileKey,
    traceContext: {
      module: 'service-reports',
      entityId: report.id,
      templateOrPanelId: template.templateId,
    },
  });

  if (!extractionResult.ok) {
    const failed = await repo.updateExtractionResult({
      id: report.id,
      expectedVersion: params.expectedVersion,
      status: 'extraction_failed',
      captureMethod: 'app_ai_ocr',
      documentId: storedDoc.id,
      extractedData: report.extractedData,
      verifiedData: report.verifiedData,
      extractionError: extractionResult.error,
    });
    await writeAudit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'service_report.extraction_failed',
      targetType: 'ServiceReport',
      targetId: report.id,
      metadata: { code: extractionResult.error.code, category: extractionResult.error.category },
    });
    return { report: failed, extractionResult };
  }

  const fields = extractionResult.fields as Record<string, ExtractedFieldEnvelope>;
  const previousDocumentId = report.documentId;
  const updated = await repo.updateExtractionResult({
    id: report.id,
    expectedVersion: params.expectedVersion,
    status: 'preliminary',
    captureMethod: 'app_ai_ocr',
    documentId: storedDoc.id,
    extractedData: fields,
    verifiedData: mapFieldsToDraftValues(fields),
    extractionError: null,
  });

  await writeAudit({
    actor: actor.email,
    actorRole: actor.role,
    action:
      previousDocumentId && previousDocumentId !== storedDoc.id
        ? 'service_report.document_replaced'
        : 'service_report.ai_extracted',
    targetType: 'ServiceReport',
    targetId: report.id,
    metadata: {
      previousDocumentId,
      documentId: storedDoc.id,
      latencyMs: extractionResult.latencyMs,
    },
  });

  return { report: updated, extractionResult };
}

/**
 * Path B: Computes derived BIA fields via FormulaRegistry from 4 H30 LCD inputs + patient height.
 */
export async function submitHardwareLcdMetrics(
  params: {
    reportId: string;
    expectedVersion: number;
    lcdInput: InBodyH30LcdInput;
  },
  actor: ExtractServiceReportActor,
  deps: ExtractServiceReportDeps = {}
): Promise<ServiceReportRecord> {
  const parsedLcd = InBodyH30LcdInputSchema.parse(params.lcdInput);
  const repo = deps.repo ?? serviceReportRepository;
  const getVitals = deps.getVitals ?? getPatientVitalSigns;
  const writeAudit = deps.writeAudit ?? logAudit;

  const { report } = await requireReportAndTemplate(params.reportId, repo);
  const heightCm = await resolvePatientHeightCm(report.patientId, parsedLcd.heightCm, getVitals);
  const derived = deriveH30LcdBodyComposition({
    weightKg: parsedLcd.weightKg,
    pbf: parsedLcd.pbf,
    smmKg: parsedLcd.smmKg,
    visceralFatLevel: parsedLcd.visceralFatLevel,
    heightCm,
  });

  const updated = await repo.updateExtractionResult({
    id: report.id,
    expectedVersion: params.expectedVersion,
    status: 'preliminary',
    captureMethod: 'hardware_lcd_derived',
    documentId: report.documentId,
    extractedData: report.extractedData,
    verifiedData: { ...derived, notes: parsedLcd.notes ?? null },
    extractionError: null,
  });

  await writeAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'service_report.lcd_captured',
    targetType: 'ServiceReport',
    targetId: report.id,
    metadata: { weightKg: derived.weightKg, bmi: derived.bmi, bmrKcal: derived.bmrKcal },
  });

  return updated;
}

/**
 * Path C: Validates and saves a full manual clinical report draft without AI OCR.
 */
export async function submitManualReportValues(
  params: {
    reportId: string;
    expectedVersion: number;
    values: Record<string, unknown>;
  },
  actor: ExtractServiceReportActor,
  deps: ExtractServiceReportDeps = {}
): Promise<ServiceReportRecord> {
  const repo = deps.repo ?? serviceReportRepository;
  const writeAudit = deps.writeAudit ?? logAudit;
  const { report, template } = await requireReportAndTemplate(params.reportId, repo);
  const validated = template.verifiedValuesSchema.parse(params.values) as Record<string, unknown>;

  const updated = await repo.updateExtractionResult({
    id: report.id,
    expectedVersion: params.expectedVersion,
    status: 'preliminary',
    captureMethod: 'manual_full',
    documentId: report.documentId,
    extractedData: report.extractedData,
    verifiedData: validated,
    extractionError: null,
  });

  await writeAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'service_report.manual_captured',
    targetType: 'ServiceReport',
    targetId: report.id,
  });

  return updated;
}
