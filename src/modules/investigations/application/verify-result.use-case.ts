import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import { getPatientProfile } from '@/lib/erpnext/services';
import { computePatientAge } from '@/lib/patients/patient-profile-metrics';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type { ProposedClinicalAction } from '@/modules/clinical-actions/domain/clinical-action.types';
import { evaluateClinicalActions } from '@/modules/clinical-actions/application/evaluate-clinical-actions.service';
import { clinicalActionRulesRepository } from '@/modules/clinical-actions/infrastructure/clinical-action-rules.repo';
import { publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import { evaluateAnalyteObservation } from '../domain/abnormal-flag-evaluator';
import type { InvestigationCatalogItem } from '../domain/catalog.types';
import type { IInvestigationCatalogRepository } from '../domain/ports/catalog.repo.port';
import type { IInvestigationEhrPort } from '../domain/ports/ehr.port';
import type { IInvestigationOrderRepository } from '../domain/ports/order.repo.port';
import type {
  IInvestigationObservationsRepository,
  IInvestigationResultRepository,
} from '../domain/ports/result.repo.port';
import {
  VerifyInvestigationResultInputSchema,
  type AnalyteObservationInput,
  type DiscriminatedInvestigationPayload,
  type InvestigationEhrSyncStatus,
  type InvestigationResultRecord,
  type VerifyInvestigationResultInput,
} from '../domain/result.types';
import {
  ConflictError,
  buildVerificationAuditSnapshot,
} from '../domain/verification-audit';
import {
  ensureDefaultInvestigationAlertSinksRegistered,
  investigationAlertSinkRegistry,
} from '../infrastructure/alert-sink-registry';
import { erpNextInvestigationGateway } from '../infrastructure/erpnext-investigation.gateway';
import { investigationCatalogRepository } from '../infrastructure/repositories/investigation-catalog.repo';
import { investigationObservationsRepository } from '../infrastructure/repositories/investigation-observations.repo';
import { investigationOrderRepository } from '../infrastructure/repositories/investigation-order.repo';
import { investigationResultRepository } from '../infrastructure/repositories/investigation-result.repo';

export interface VerifyResultActor {
  readonly userId: string;
  readonly email: string;
  readonly role: string;
}

export interface VerifyResultDeps {
  readonly resultRepo?: IInvestigationResultRepository;
  readonly obsRepo?: IInvestigationObservationsRepository;
  readonly orderRepo?: IInvestigationOrderRepository;
  readonly catalogRepo?: Pick<IInvestigationCatalogRepository, 'listCatalogItems'>;
  readonly ehrPort?: IInvestigationEhrPort;
  readonly dispatchAlerts?: typeof investigationAlertSinkRegistry.dispatch;
  readonly listClinicalRules?: () => ReturnType<typeof clinicalActionRulesRepository.listAll>;
  readonly loadDemographics?: (
    patientId: string
  ) => Promise<{ sex: string | null; ageYears: number | null }>;
  readonly publishEvent?: typeof publishDomainEvent;
  readonly audit?: (entry: AuditEntry) => Promise<void>;
}

function flattenPayloadForAudit(
  payload: DiscriminatedInvestigationPayload | null
): Record<string, unknown> {
  if (!payload) return {};
  if (payload.domain === 'laboratory') {
    const out: Record<string, unknown> = {};
    for (const a of payload.analytes) {
      out[a.analyteCode] = a.numericValue ?? a.textValue ?? a.reportedValue ?? null;
    }
    return out;
  }
  return { ...payload };
}

function reEvaluateVerifiedAnalytes(
  analytes: readonly AnalyteObservationInput[],
  catalogItems: readonly InvestigationCatalogItem[],
  demographics: { readonly sex: string | null; readonly ageYears: number | null }
): {
  analytes: AnalyteObservationInput[];
  counts: {
    abnormalCount: number;
    criticalCount: number;
    ambiguousCount: number;
    unitMismatchCount: number;
  };
} {
  let abnormalCount = 0;
  let criticalCount = 0;
  let ambiguousCount = 0;
  let unitMismatchCount = 0;

  const evaluated = analytes.map((entry) => {
    const item = entry.catalogItemId
      ? catalogItems.find((i) => i.id === entry.catalogItemId)
      : undefined;
    const def = item?.analytes.find((a) => a.analyteCode === entry.analyteCode) ?? null;
    const outcome = evaluateAnalyteObservation({
      rawValue:
        entry.reportedValue ??
        (entry.numericValue !== null ? String(entry.numericValue) : entry.textValue),
      rawUnit: entry.reportedUnit ?? entry.unit,
      rawRefRangeText: entry.refRangeText,
      labPrintedFlag: entry.labPrintedFlag,
      analyteDef: def,
      patientSex: demographics.sex,
      patientAgeYears: demographics.ageYears,
    });

    if (outcome.flag === 'critical') criticalCount += 1;
    if (outcome.flag === 'low' || outcome.flag === 'high' || outcome.flag === 'critical') {
      abnormalCount += 1;
    }
    if (outcome.flag === 'unit_mismatch') unitMismatchCount += 1;
    if (entry.mappingStatus === 'ambiguous') ambiguousCount += 1;

    return {
      ...entry,
      numericValue: outcome.numericValue,
      textValue: outcome.textValue,
      unit: outcome.unit,
      conversionApplied: outcome.conversionApplied,
      refLow: outcome.refLow,
      refHigh: outcome.refHigh,
      flag: outcome.flag,
      flagDiscrepancy: outcome.flagDiscrepancy,
    };
  });

  return {
    analytes: evaluated,
    counts: { abnormalCount, criticalCount, ambiguousCount, unitMismatchCount },
  };
}

/**
 * Verifies (`final`) or amends (`amended`) a clinical investigation result with strict optimistic locking,
 * immutable VerificationAudit diffs, normalized observation persistence, idempotent Marely HMS sync,
 * critical clinical alerting, and clinical action evaluation.
 */
export async function verifyOrAmendInvestigationResult(
  params: {
    readonly tenantId: string;
    readonly input: VerifyInvestigationResultInput;
    readonly actor: VerifyResultActor;
    readonly mode: 'verify' | 'amend';
  },
  deps: VerifyResultDeps = {}
): Promise<{
  readonly result: InvestigationResultRecord;
  readonly proposedClinicalActions: readonly ProposedClinicalAction[];
}> {
  const parsed = VerifyInvestigationResultInputSchema.parse(params.input);
  if (params.mode === 'amend' && !parsed.amendmentReason?.trim()) {
    throw new Error('Amendment reason is required when amending a signed-off investigation result.');
  }

  const resultRepo = deps.resultRepo ?? investigationResultRepository;
  const obsRepo = deps.obsRepo ?? investigationObservationsRepository;
  const orderRepo = deps.orderRepo ?? investigationOrderRepository;
  const catalogRepo = deps.catalogRepo ?? investigationCatalogRepository;
  const ehrPort = deps.ehrPort ?? erpNextInvestigationGateway;
  const emit = deps.publishEvent ?? publishDomainEvent;
  const audit = deps.audit ?? logAudit;
  const listRules =
    deps.listClinicalRules ?? (() => clinicalActionRulesRepository.listAll({ activeOnly: true }));
  const loadDemographics =
    deps.loadDemographics ??
    (async (patientId: string) => {
      const p = await getPatientProfile(patientId).catch(() => null);
      return { sex: p?.sex ?? null, ageYears: p?.dob ? computePatientAge(p.dob) : null };
    });

  if (!deps.dispatchAlerts) {
    ensureDefaultInvestigationAlertSinksRegistered();
  }
  const dispatchAlerts =
    deps.dispatchAlerts ?? ((evt) => investigationAlertSinkRegistry.dispatch(evt));

  const existing = await resultRepo.findById(params.tenantId, parsed.resultId);
  if (!existing) {
    throw new Error(`Investigation result "${parsed.resultId}" not found.`);
  }
  if (existing.version !== parsed.expectedVersion) {
    throw new ConflictError(
      `Concurrent modification detected on result ${existing.id} (expected v${parsed.expectedVersion}, actual v${existing.version}).`
    );
  }
  if (params.mode === 'verify' && (existing.status === 'final' || existing.status === 'amended')) {
    throw new ConflictError(`Result ${existing.id} is already verified (${existing.status}). Use amend instead.`);
  }
  if (params.mode === 'amend' && existing.status !== 'final' && existing.status !== 'amended') {
    throw new Error('Only final or previously amended results can be amended.');
  }

  const [catalogItems, demographics] = await Promise.all([
    catalogRepo.listCatalogItems(params.tenantId, { activeOnly: true }),
    loadDemographics(existing.patientId),
  ]);

  let finalPayload: DiscriminatedInvestigationPayload = parsed.payload;
  let counts = { abnormalCount: 0, criticalCount: 0, ambiguousCount: 0, unitMismatchCount: 0 };

  if (parsed.payload.domain === 'laboratory') {
    const evaluated = reEvaluateVerifiedAnalytes(parsed.payload.analytes, catalogItems, demographics);
    finalPayload = { ...parsed.payload, analytes: evaluated.analytes };
    counts = evaluated.counts;
  }

  const confidenceSummary: Record<string, 'high' | 'medium' | 'low'> = {};
  if (existing.extractedPayload?.domain === 'laboratory') {
    for (const a of existing.extractedPayload.analytes) {
      confidenceSummary[a.analyteCode] = a.mappingStatus === 'ambiguous' ? 'low' : 'high';
    }
  }

  const verificationAudit = buildVerificationAuditSnapshot({
    actor: params.actor,
    originalValues: flattenPayloadForAudit(existing.extractedPayload),
    finalValues: flattenPayloadForAudit(finalPayload),
    confidenceSummary,
    amendmentReason: parsed.amendmentReason?.trim(),
  });

  const order = existing.orderId
    ? await orderRepo.findById(params.tenantId, existing.orderId)
    : null;
  const templateNamesByCatalogItemId: Record<string, string | null> = {};
  for (const item of catalogItems) {
    templateNamesByCatalogItemId[item.id] = item.erpnextTemplateName;
  }

  let ehrSyncStatus: InvestigationEhrSyncStatus;
  try {
    const synced = await ehrPort.syncVerifiedResult({
      tenantId: params.tenantId,
      resultId: existing.id,
      patientId: existing.patientId,
      practitionerId: order?.practitionerId ?? existing.createdBy,
      performingCenter: parsed.performingCenter,
      reportDate: parsed.reportDate,
      payload: finalPayload,
      templateNamesByCatalogItemId,
    });
    ehrSyncStatus = {
      state: 'synced',
      externalDoctype: synced.externalDoctype,
      externalDocName: synced.externalDocName,
      retryCount: existing.ehrSyncStatus.retryCount,
      lastSyncedAt: formatMariaDbDateTime(new Date()),
    };
  } catch (err) {
    ehrSyncStatus = {
      state: 'failed',
      error: err instanceof Error ? err.message : String(err),
      retryCount: existing.ehrSyncStatus.retryCount + 1,
    };
  }

  const verifiedAt = formatMariaDbDateTime(new Date());
  const nextStatus = params.mode === 'amend' ? 'amended' : 'final';

  const savedResult = await resultRepo.verifyWithOptimisticLock({
    tenantId: params.tenantId,
    resultId: existing.id,
    expectedVersion: parsed.expectedVersion,
    nextStatus,
    performingCenter: parsed.performingCenter,
    reportDate: parsed.reportDate,
    verifiedPayload: finalPayload,
    verificationAudit,
    ehrSyncStatus,
    counts,
    verifiedBy: params.actor.userId,
    verifiedAt,
  });

  if (finalPayload.domain === 'laboratory') {
    await obsRepo.replaceForVerifiedResult({
      tenantId: params.tenantId,
      resultId: savedResult.id,
      patientId: savedResult.patientId,
      observedAt: parsed.reportDate,
      observations: finalPayload.analytes.map((a) => ({
        catalogItemId: a.catalogItemId,
        analyteCode: a.analyteCode,
        analyteNameEn: a.analyteNameEn,
        analyteNameAr: a.analyteNameAr,
        scalarKind: a.scalarKind,
        reportedValue: a.reportedValue,
        reportedUnit: a.reportedUnit,
        numericValue: a.numericValue,
        textValue: a.textValue,
        unit: a.unit,
        conversionApplied: a.conversionApplied,
        refLow: a.refLow,
        refHigh: a.refHigh,
        refRangeText: a.refRangeText,
        flag: a.flag,
        labPrintedFlag: a.labPrintedFlag,
        flagDiscrepancy: a.flagDiscrepancy,
      })),
    });
  }

  if (order && order.status !== 'completed' && order.status !== 'cancelled') {
    await orderRepo.transitionStatusWithOptimisticLock({
      tenantId: params.tenantId,
      orderId: order.id,
      expectedVersion: order.version,
      nextStatus: 'completed',
      itemStatusUpdates: order.items.map((item) => ({ itemId: item.id, status: 'verified' })),
    });
  }

  const flaggedAnalytes =
    finalPayload.domain === 'laboratory'
      ? finalPayload.analytes
          .filter((a) => a.flag === 'critical')
          .map((a) => a.analyteNameEn)
      : [];

  await dispatchAlerts({
    tenantId: params.tenantId,
    patientId: savedResult.patientId,
    resultId: savedResult.id,
    domain: savedResult.domain,
    criticalCount: counts.criticalCount,
    abnormalCount: counts.abnormalCount,
    flaggedAnalyteNames: flaggedAnalytes,
    verifiedAt,
  });

  const activeRules = await listRules().catch(() => []);
  const obsMap: Record<string, unknown> = {};
  if (finalPayload.domain === 'laboratory') {
    for (const a of finalPayload.analytes) {
      obsMap[a.analyteCode] = { value: a.numericValue ?? a.textValue, flag: a.flag, unit: a.unit };
    }
  }
  const proposedClinicalActions = evaluateClinicalActions(
    {
      investigations: { ...obsMap, criticalCount: counts.criticalCount, abnormalCount: counts.abnormalCount },
    } as never,
    activeRules
  );

  await emit(
    'investigations.result_verified',
    {
      resultId: savedResult.id,
      patientId: savedResult.patientId,
      domain: savedResult.domain,
      status: savedResult.status,
      criticalCount: counts.criticalCount,
    },
    params.tenantId
  );

  if (counts.criticalCount > 0) {
    await emit(
      'investigations.critical_alert_triggered',
      {
        resultId: savedResult.id,
        patientId: savedResult.patientId,
        criticalCount: counts.criticalCount,
      },
      params.tenantId
    );
  }

  await audit({
    actor: params.actor.email,
    actorRole: params.actor.role,
    action: params.mode === 'amend' ? 'investigations.result.amend' : 'investigations.result.verify',
    targetType: 'InvestigationResult',
    targetId: savedResult.id,
    metadata: {
      version: savedResult.version,
      ehrSyncState: savedResult.ehrSyncStatus.state,
      humanCorrectedCount: verificationAudit.humanCorrectedFields.length,
      criticalCount: counts.criticalCount,
    },
  });

  return { result: savedResult, proposedClinicalActions };
}

/**
 * Retries Marely HMS EHR synchronization idempotently for an already verified result.
 */
export async function retryInvestigationEhrSync(
  params: {
    readonly tenantId: string;
    readonly resultId: string;
    readonly actor: VerifyResultActor;
  },
  deps: Pick<VerifyResultDeps, 'resultRepo' | 'orderRepo' | 'catalogRepo' | 'ehrPort' | 'audit'> = {}
): Promise<InvestigationResultRecord> {
  const resultRepo = deps.resultRepo ?? investigationResultRepository;
  const orderRepo = deps.orderRepo ?? investigationOrderRepository;
  const catalogRepo = deps.catalogRepo ?? investigationCatalogRepository;
  const ehrPort = deps.ehrPort ?? erpNextInvestigationGateway;
  const audit = deps.audit ?? logAudit;

  const existing = await resultRepo.findById(params.tenantId, params.resultId);
  if (!existing || !existing.verifiedPayload || !existing.reportDate) {
    throw new Error('Only verified results can be synchronized to Marely HMS.');
  }

  const [order, catalogItems] = await Promise.all([
    existing.orderId ? orderRepo.findById(params.tenantId, existing.orderId) : Promise.resolve(null),
    catalogRepo.listCatalogItems(params.tenantId, { activeOnly: true }),
  ]);
  const templateMap: Record<string, string | null> = {};
  for (const item of catalogItems) {
    templateMap[item.id] = item.erpnextTemplateName;
  }

  let nextSync: InvestigationEhrSyncStatus;
  try {
    const synced = await ehrPort.syncVerifiedResult({
      tenantId: params.tenantId,
      resultId: existing.id,
      patientId: existing.patientId,
      practitionerId: order?.practitionerId ?? existing.createdBy,
      performingCenter: existing.performingCenter,
      reportDate: existing.reportDate,
      payload: existing.verifiedPayload,
      templateNamesByCatalogItemId: templateMap,
    });
    nextSync = {
      state: 'synced',
      externalDoctype: synced.externalDoctype,
      externalDocName: synced.externalDocName,
      retryCount: existing.ehrSyncStatus.retryCount,
      lastSyncedAt: formatMariaDbDateTime(new Date()),
    };
  } catch (err) {
    nextSync = {
      state: 'failed',
      error: err instanceof Error ? err.message : String(err),
      retryCount: existing.ehrSyncStatus.retryCount + 1,
    };
  }

  const updated = await resultRepo.updateEhrSyncStatus({
    tenantId: params.tenantId,
    resultId: existing.id,
    ehrSyncStatus: nextSync,
  });

  await audit({
    actor: params.actor.email,
    actorRole: params.actor.role,
    action: 'investigations.result.retry_ehr_sync',
    targetType: 'InvestigationResult',
    targetId: updated.id,
    metadata: { ehrSyncState: nextSync.state },
  });

  return updated;
}
