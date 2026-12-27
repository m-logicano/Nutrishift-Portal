import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { getPatientVitalSigns } from '@/lib/erpnext/services';
import type { ICareGateway } from '@/modules/care/domain/care-gateway.interface';
import { careGateway } from '@/modules/care/infrastructure/erpnext-care.gateway';
import type {
  ISyncAdapter,
  SyncAdapterResult,
  SyncExecutionContext,
} from '../../domain/sync-adapter.port';

export interface ErpNextVitalsAdapterDeps {
  readonly careGateway?: Pick<ICareGateway, 'recordQuickVitals'>;
  readonly getLatestVitals?: typeof getPatientVitalSigns;
}

function readPositiveNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value;
}

function normalizeHeightCm(rawHeight: number): number {
  return rawHeight <= DIAGNOSTICS_CONFIG.inbody.formulas.heightMetersThreshold
    ? Math.round(rawHeight * 100)
    : rawHeight;
}

function resolveAbsoluteInbodyUrl(proxyUrl: string | null): string | undefined {
  if (!proxyUrl) {
    return undefined;
  }
  if (/^https?:\/\//i.test(proxyUrl)) {
    return proxyUrl;
  }
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (baseUrl && /^https?:\/\//i.test(baseUrl)) {
    return `${baseUrl.replace(/\/$/, '')}${proxyUrl}`;
  }
  return undefined;
}

/**
 * Sync adapter projecting verified weight/height telemetry into ERPNext Vital Signs via ICareGateway.
 */
export class ErpNextVitalsSyncAdapter implements ISyncAdapter {
  readonly targetId = DIAGNOSTICS_CONFIG.sync.targetIds.erpnextVitalSigns;

  constructor(private readonly deps: ErpNextVitalsAdapterDeps = {}) {}

  /** Records vital signs idempotently tagged with serviceReportId into ERPNext. */
  async sync(
    serviceReportId: string,
    mappedPayload: Readonly<Record<string, unknown>>,
    context: SyncExecutionContext
  ): Promise<SyncAdapterResult> {
    const weightKg = readPositiveNumber(mappedPayload.weightKg);
    if (weightKg === null) {
      throw new Error(
        `ErpNextVitalsSyncAdapter: valid positive weightKg required for report "${serviceReportId}".`
      );
    }

    const heightCm = await this.resolveHeightCm(mappedPayload.heightCm, context.patientId);
    const noteText = typeof mappedPayload.notes === 'string' ? mappedPayload.notes.trim() : '';
    const correlationTag = `[serviceReportId:${serviceReportId}] [${context.captureMethod}]`;
    const notes = noteText ? `${correlationTag} ${noteText}` : correlationTag;

    const gateway = this.deps.careGateway ?? careGateway;
    const vitals = await gateway.recordQuickVitals(
      {
        patientId: context.patientId,
        appointmentId: context.appointmentId ?? undefined,
        weightKg,
        heightCm,
        notes,
        inbodyFileUrl: resolveAbsoluteInbodyUrl(context.documentProxyUrl),
      },
      context.actor
    );

    return { externalRecordId: vitals.id };
  }

  private async resolveHeightCm(mappedHeight: unknown, patientId: string): Promise<number> {
    const directHeight = readPositiveNumber(mappedHeight);
    if (directHeight !== null) {
      return normalizeHeightCm(directHeight);
    }
    const fetchVitals = this.deps.getLatestVitals ?? getPatientVitalSigns;
    const history = await fetchVitals(patientId);
    for (const entry of history) {
      if (typeof entry.height === 'number' && Number.isFinite(entry.height) && entry.height > 0) {
        return normalizeHeightCm(entry.height);
      }
    }
    throw new Error(
      `ErpNextVitalsSyncAdapter: patient "${patientId}" has no recorded heightCm for ERPNext Vital Signs BMI sync.`
    );
  }
}

export const erpNextVitalsSyncAdapter = new ErpNextVitalsSyncAdapter();
