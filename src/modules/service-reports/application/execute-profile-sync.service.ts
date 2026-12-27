import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { logAudit } from '@/lib/audit/logger';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  ServiceReportRecord,
  TargetSyncState,
} from '../domain/service-report.types';
import type { SyncExecutionContext } from '../domain/sync-adapter.port';
import type { SyncRule } from '../domain/sync-rule.types';
import {
  serviceReportRepository,
  type IServiceReportRepository,
} from '../infrastructure/service-report.repo';
import { ensureSyncAdaptersRegistered } from '../infrastructure/sync-adapters/register-adapters';
import { syncAdapterRegistry } from '../infrastructure/sync-adapter-registry';
import { ensureServiceReportTemplatesRegistered } from '../templates/register-templates';
import { serviceReportTemplateRegistry } from '../templates/template-registry';

export interface ExecuteProfileSyncActor {
  readonly email: string;
  readonly name: string;
  readonly role: string;
}

export interface ExecuteProfileSyncDeps {
  readonly repo?: IServiceReportRepository;
  readonly registry?: Pick<typeof syncAdapterRegistry, 'get'>;
  readonly writeAudit?: typeof logAudit;
}

function buildMappedPayload(
  rule: SyncRule,
  verifiedData: Readonly<Record<string, unknown>>
): Record<string, unknown> {
  const mapped: Record<string, unknown> = {};
  for (const [targetKey, sourceKey] of Object.entries(rule.fieldMapping)) {
    if (sourceKey && sourceKey in verifiedData) {
      mapped[targetKey] = verifiedData[sourceKey];
    }
  }
  if (!('assessedAt' in mapped) && typeof verifiedData.assessedAt === 'string') {
    mapped.assessedAt = verifiedData.assessedAt;
  }
  return mapped;
}

function buildExecutionContext(
  report: ServiceReportRecord,
  actor: ExecuteProfileSyncActor
): SyncExecutionContext {
  return {
    patientId: report.patientId,
    appointmentId: report.appointmentId,
    documentId: report.documentId,
    documentProxyUrl: report.documentId
      ? `${DIAGNOSTICS_CONFIG.routes.storageFileProxy(report.documentId)}?action=view`
      : null,
    captureMethod: report.captureMethod ?? 'manual_full',
    actor,
  };
}

function assertSyncableReport(report: ServiceReportRecord | null, reportId: string): ServiceReportRecord {
  if (!report) {
    throw new Error(`ServiceReport "${reportId}" not found.`);
  }
  if (report.status !== 'final' && report.status !== 'amended') {
    throw new Error(
      `ServiceReport "${report.id}" must be "final" or "amended" before syncing (status="${report.status}").`
    );
  }
  if (!report.verifiedData) {
    throw new Error(`ServiceReport "${report.id}" has no verifiedData to sync.`);
  }
  return report;
}

async function runSingleTargetRule(
  report: ServiceReportRecord,
  rule: SyncRule,
  priorState: TargetSyncState | undefined,
  actor: ExecuteProfileSyncActor,
  adapterRegistry: Pick<typeof syncAdapterRegistry, 'get'>
): Promise<TargetSyncState> {
  const adapter = adapterRegistry.get(rule.targetId);
  const mappedPayload = buildMappedPayload(rule, report.verifiedData ?? {});
  const context = buildExecutionContext(report, actor);
  const idempotencyKey = `${report.id}:${rule.targetId}:${report.version}`;
  const retryCount = priorState?.retryCount ?? 0;

  try {
    const result = await adapter.sync(
      report.id,
      { ...mappedPayload, _idempotencyKey: idempotencyKey },
      context
    );
    return {
      targetId: rule.targetId,
      status: 'synced',
      syncedAt: formatMariaDbDateTime(new Date()),
      externalRecordId: result.externalRecordId ?? priorState?.externalRecordId,
      retryCount,
    };
  } catch (error) {
    return {
      targetId: rule.targetId,
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
      retryCount: retryCount + 1,
    };
  }
}

/**
 * Synchronizes all enabled downstream targets for a finalized/amended service report.
 * Isolates failures per target without throwing away successful target projections.
 */
export async function executeProfileSync(
  reportId: string,
  actor: ExecuteProfileSyncActor,
  deps: ExecuteProfileSyncDeps = {}
): Promise<ServiceReportRecord> {
  ensureServiceReportTemplatesRegistered();
  if (!deps.registry) {
    ensureSyncAdaptersRegistered();
  }

  const repo = deps.repo ?? serviceReportRepository;
  const adapterRegistry = deps.registry ?? syncAdapterRegistry;
  const writeAudit = deps.writeAudit ?? logAudit;
  const report = assertSyncableReport(await repo.findById(reportId), reportId);
  const template = serviceReportTemplateRegistry.getByTemplateId(report.templateId);

  const nextSyncStatus: Record<string, TargetSyncState> = { ...report.syncStatus };
  for (const rule of template.syncRules) {
    if (!rule.enabled) {
      continue;
    }
    nextSyncStatus[rule.targetId] = await runSingleTargetRule(
      report,
      rule,
      nextSyncStatus[rule.targetId],
      actor,
      adapterRegistry
    );
  }

  await repo.updateSyncStatus(report.id, nextSyncStatus);
  await writeAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'service_report.sync_executed',
    targetType: 'ServiceReport',
    targetId: report.id,
    metadata: { syncStatus: nextSyncStatus },
  });

  return { ...report, syncStatus: nextSyncStatus };
}

/**
 * Retries a single failed/pending downstream target without re-running already synced targets.
 */
export async function retrySyncTarget(
  reportId: string,
  targetId: string,
  actor: ExecuteProfileSyncActor,
  deps: ExecuteProfileSyncDeps = {}
): Promise<ServiceReportRecord> {
  ensureServiceReportTemplatesRegistered();
  if (!deps.registry) {
    ensureSyncAdaptersRegistered();
  }

  const repo = deps.repo ?? serviceReportRepository;
  const adapterRegistry = deps.registry ?? syncAdapterRegistry;
  const writeAudit = deps.writeAudit ?? logAudit;
  const report = assertSyncableReport(await repo.findById(reportId), reportId);
  const existing = report.syncStatus[targetId];

  if (existing?.status === 'synced') {
    return report;
  }

  const template = serviceReportTemplateRegistry.getByTemplateId(report.templateId);
  const matchingRule = template.syncRules.find((r) => r.enabled && r.targetId === targetId);
  if (!matchingRule) {
    throw new Error(
      `No enabled sync rule "${targetId}" found on template "${template.templateId}".`
    );
  }

  const outcome = await runSingleTargetRule(
    report,
    matchingRule,
    existing,
    actor,
    adapterRegistry
  );
  const nextSyncStatus: Record<string, TargetSyncState> = {
    ...report.syncStatus,
    [targetId]: outcome,
  };

  await repo.updateSyncStatus(report.id, nextSyncStatus);
  await writeAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'service_report.sync_retried',
    targetType: 'ServiceReport',
    targetId: report.id,
    metadata: { targetId, status: outcome.status, error: outcome.error },
  });

  return { ...report, syncStatus: nextSyncStatus };
}
