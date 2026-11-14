import { logAudit } from '@/lib/audit/logger';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  ExtractedFieldEnvelope,
  ExtractionConfidence,
} from '@/modules/ai/structured-extractor.types';
import {
  ConflictError,
  VerifyReportInputSchema,
  type ServiceReportRecord,
  type TargetSyncState,
  type VerifyReportInput,
} from '../domain/service-report.types';
import { formulaRegistry } from '../domain/formulas/formula-registry';
import type { ServiceReportTemplate } from '../domain/service-report-template.types';
import {
  computeVerificationDiff,
  type VerificationAudit,
} from '../domain/verification-audit.types';
import {
  serviceReportRepository,
  type IServiceReportRepository,
} from '../infrastructure/service-report.repo';
import { ensureServiceReportTemplatesRegistered } from '../templates/register-templates';
import { serviceReportTemplateRegistry } from '../templates/template-registry';

export class InvalidReportTransitionError extends Error {
  constructor(reportId: string, currentStatus: string) {
    super(`ServiceReport "${reportId}" cannot be verified from status "${currentStatus}".`);
    this.name = 'InvalidReportTransitionError';
  }
}

export interface VerifyReportActor {
  readonly userId: string;
  readonly email: string;
  readonly role: string;
}

export interface VerifyReportDeps {
  readonly repo?: IServiceReportRepository;
  readonly writeAudit?: typeof logAudit;
}

function resolveTargetVerificationStatus(currentStatus: ServiceReportRecord['status']): 'final' | 'amended' {
  if (currentStatus === 'preliminary' || currentStatus === 'extraction_failed') {
    return 'final';
  }
  if (currentStatus === 'final' || currentStatus === 'amended') {
    return 'amended';
  }
  throw new InvalidReportTransitionError('report', currentStatus);
}

function extractOriginalAiValuesAndConfidence(
  extractedData: Record<string, ExtractedFieldEnvelope> | null
): {
  aiOriginalValues: Record<string, unknown>;
  confidenceReport: Record<string, ExtractionConfidence>;
} {
  const aiOriginalValues: Record<string, unknown> = {};
  const confidenceReport: Record<string, ExtractionConfidence> = {};
  if (!extractedData) {
    return { aiOriginalValues, confidenceReport };
  }
  for (const [key, envelope] of Object.entries(extractedData)) {
    aiOriginalValues[key] = envelope.value ?? null;
    confidenceReport[key] = envelope.confidence;
  }
  return { aiOriginalValues, confidenceReport };
}

function resolveAssessedAt(
  explicitAssessedAt: string | undefined,
  report: ServiceReportRecord
): string {
  if (explicitAssessedAt && explicitAssessedAt.trim().length > 0) {
    return formatMariaDbDateTime(explicitAssessedAt);
  }
  const extractedDate = report.extractedData?.assessedAt?.value;
  if (typeof extractedDate === 'string' && extractedDate.trim().length > 0) {
    return formatMariaDbDateTime(extractedDate);
  }
  const previousAssessedAt = report.verifiedData?.assessedAt;
  if (typeof previousAssessedAt === 'string' && previousAssessedAt.trim().length > 0) {
    return formatMariaDbDateTime(previousAssessedAt);
  }
  return formatMariaDbDateTime(new Date());
}

function ensureSyncStateMap(
  template: ServiceReportTemplate,
  existing: Record<string, TargetSyncState>
): Record<string, TargetSyncState> {
  const next: Record<string, TargetSyncState> = { ...existing };
  for (const rule of template.syncRules) {
    if (rule.enabled && !next[rule.targetId]) {
      next[rule.targetId] = {
        targetId: rule.targetId,
        status: 'pending',
        retryCount: 0,
      };
    }
  }
  return next;
}

function collectNumericValues(record: Record<string, unknown>): Record<string, number> {
  const numericInputs: Record<string, number> = {};
  for (const [k, val] of Object.entries(record)) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      numericInputs[k] = val;
    }
  }
  return numericInputs;
}

function hasRequiredNumericDeps(
  deps: readonly string[],
  numericInputs: Readonly<Record<string, number>>
): boolean {
  return deps.every((dep) => numericInputs[dep] !== undefined);
}

function deriveMissingComputedFields(
  template: ServiceReportTemplate,
  parsedValues: Record<string, unknown>
): Record<string, unknown> {
  const derived: Record<string, unknown> = { ...parsedValues };
  for (const field of template.fields) {
    const alreadySet = derived[field.key] !== undefined && derived[field.key] !== null;
    if (!field.computedFormula || alreadySet) continue;

    const numericInputs = collectNumericValues(derived);
    if (!hasRequiredNumericDeps(field.dependsOn ?? [], numericInputs)) continue;

    const computed = formulaRegistry.compute(field.computedFormula, numericInputs);
    if (computed !== null) {
      derived[field.key] = computed;
    }
  }
  return derived;
}

function buildVerificationAuditRecord(
  actor: VerifyReportActor,
  report: ServiceReportRecord,
  parsedValues: Record<string, unknown>
): VerificationAudit {
  const { aiOriginalValues, confidenceReport } = extractOriginalAiValuesAndConfidence(
    report.extractedData
  );
  const baselineForDiff =
    Object.keys(aiOriginalValues).length > 0 ? aiOriginalValues : (report.verifiedData ?? {});
  const diffs = computeVerificationDiff(baselineForDiff, parsedValues);
  return {
    verifiedBy: { userId: actor.userId, email: actor.email, role: actor.role },
    verifiedAt: formatMariaDbDateTime(new Date()),
    aiOriginalValues: baselineForDiff,
    humanCorrectedFields: diffs.map((entry) => entry.fieldKey),
    finalValues: parsedValues,
    confidenceReport,
  };
}

/**
 * Governance-only clinical verification service.
 * Enforces optimistic locking, validates against template Zod schema, and records immutable VerificationAudit.
 */
export async function verifyServiceReport(
  rawInput: VerifyReportInput,
  actor: VerifyReportActor,
  deps: VerifyReportDeps = {}
): Promise<ServiceReportRecord> {
  const input = VerifyReportInputSchema.parse(rawInput);
  ensureServiceReportTemplatesRegistered();

  const repo = deps.repo ?? serviceReportRepository;
  const writeAudit = deps.writeAudit ?? logAudit;
  const report = await repo.findById(input.reportId);
  if (!report) throw new Error(`ServiceReport "${input.reportId}" not found.`);
  if (report.version !== input.expectedVersion) {
    throw new ConflictError(
      `ServiceReport "${report.id}" expected version ${input.expectedVersion}, found ${report.version}.`
    );
  }

  const nextStatus = resolveTargetVerificationStatus(report.status);
  const template = serviceReportTemplateRegistry.getByTemplateId(report.templateId);
  const parsedValues = template.verifiedValuesSchema.parse(
    input.verifiedValues
  ) as Record<string, unknown>;
  const enrichedValues = deriveMissingComputedFields(template, parsedValues);
  const assessedAt = resolveAssessedAt(input.assessedAt, report);
  const verificationAudit = buildVerificationAuditRecord(actor, report, parsedValues);

  const committed = await repo.updateVerifiedWithOptimisticLock({
    id: report.id,
    expectedVersion: input.expectedVersion,
    status: nextStatus,
    captureMethod: input.captureMethod,
    verifiedData: { ...enrichedValues, assessedAt },
    verificationAudit,
    syncStatus: ensureSyncStateMap(template, report.syncStatus),
  });

  await writeAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: nextStatus === 'amended' ? 'service_report.amended' : 'service_report.verified',
    targetType: 'ServiceReport',
    targetId: committed.id,
    metadata: {
      patientId: committed.patientId,
      version: committed.version,
      correctedFields: verificationAudit.humanCorrectedFields,
      assessedAt,
    },
  });

  return committed;
}
