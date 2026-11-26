import { randomUUID } from 'node:crypto';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  ISyncAdapter,
  SyncAdapterResult,
  SyncExecutionContext,
} from '../../domain/sync-adapter.port';
import {
  inBodyAssessmentRepository,
  type IInBodyAssessmentRepository,
} from '../inbody-assessment.repo';

function readNullableNumber(payload: Readonly<Record<string, unknown>>, key: string): number | null {
  const val = payload[key];
  if (val === null || val === undefined || val === '') {
    return null;
  }
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function readNullableInt(payload: Readonly<Record<string, unknown>>, key: string): number | null {
  const num = readNullableNumber(payload, key);
  return num === null ? null : Math.round(num);
}

/**
 * Sync adapter projecting verified service report metrics into MariaDB patient_inbody_assessments.
 */
export class InBodyLedgerSyncAdapter implements ISyncAdapter {
  readonly targetId = DIAGNOSTICS_CONFIG.sync.targetIds.inbodyAssessments;

  constructor(
    private readonly repo: IInBodyAssessmentRepository = inBodyAssessmentRepository
  ) {}

  /** Idempotently upserts an InBody assessment row keyed by serviceReportId. */
  async sync(
    serviceReportId: string,
    mappedPayload: Readonly<Record<string, unknown>>,
    context: SyncExecutionContext
  ): Promise<SyncAdapterResult> {
    const weightKg = readNullableNumber(mappedPayload, 'weightKg');
    if (weightKg === null || weightKg <= 0) {
      throw new Error(
        `InBodyLedgerSyncAdapter: valid positive weightKg is required for report "${serviceReportId}".`
      );
    }

    const rawAssessedAt = mappedPayload.assessedAt;
    const assessedAt =
      typeof rawAssessedAt === 'string' && rawAssessedAt.trim().length > 0
        ? formatMariaDbDateTime(rawAssessedAt)
        : formatMariaDbDateTime(new Date());

    const rawDeviceModel = mappedPayload.deviceModel;
    const deviceModel =
      typeof rawDeviceModel === 'string' && rawDeviceModel.trim().length > 0
        ? rawDeviceModel.trim()
        : 'H30';

    const rawExternalScanId = mappedPayload.externalScanId;
    const externalScanId =
      typeof rawExternalScanId === 'string' && rawExternalScanId.trim().length > 0
        ? rawExternalScanId.trim()
        : null;

    const rawExtendedMetrics = mappedPayload.extendedMetricsJson;
    const extendedMetricsJson =
      rawExtendedMetrics && typeof rawExtendedMetrics === 'object' && !Array.isArray(rawExtendedMetrics)
        ? (rawExtendedMetrics as Record<string, unknown>)
        : null;

    const persisted = await this.repo.upsertByServiceReportId({
      id: randomUUID(),
      patientId: context.patientId,
      serviceReportId,
      documentId: context.documentId,
      assessedAt,
      weightKg,
      heightCm: readNullableNumber(mappedPayload, 'heightCm'),
      bmi: readNullableNumber(mappedPayload, 'bmi'),
      smmKg: readNullableNumber(mappedPayload, 'smmKg'),
      bfmKg: readNullableNumber(mappedPayload, 'bfmKg'),
      ffmKg: readNullableNumber(mappedPayload, 'ffmKg'),
      pbf: readNullableNumber(mappedPayload, 'pbf'),
      visceralFatLevel: readNullableInt(mappedPayload, 'visceralFatLevel'),
      bmrKcal: readNullableInt(mappedPayload, 'bmrKcal'),
      whr: readNullableNumber(mappedPayload, 'whr'),
      inbodyScore: readNullableInt(mappedPayload, 'inbodyScore'),
      tbwLiters: readNullableNumber(mappedPayload, 'tbwLiters'),
      captureMethod: context.captureMethod,
      deviceModel,
      externalScanId,
      extendedMetricsJson,
      verifiedBy: context.actor.email,
    });

    return { externalRecordId: persisted.id };
  }
}

export const inBodyLedgerSyncAdapter = new InBodyLedgerSyncAdapter();
