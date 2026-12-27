import type { InBodyCaptureMethod } from './service-report.types';

export interface SyncExecutionContext {
  readonly patientId: string;
  readonly appointmentId?: string | null;
  readonly documentId: string | null;
  readonly documentProxyUrl: string | null;
  readonly captureMethod: InBodyCaptureMethod;
  readonly actor: {
    readonly email: string;
    readonly name: string;
    readonly role: string;
  };
}

export interface SyncAdapterResult {
  readonly externalRecordId?: string;
}

export interface SyncTargetOutcome {
  readonly targetId: string;
  readonly status: 'synced' | 'failed';
  readonly externalRecordId?: string;
  readonly error?: string;
  readonly syncedAt?: string;
}

/**
 * Port interface implemented by each downstream profile synchronization adapter.
 */
export interface ISyncAdapter {
  readonly targetId: string;
  /**
   * Must be idempotent using `serviceReportId` as the correlation/upsert key.
   */
  sync(
    serviceReportId: string,
    mappedPayload: Readonly<Record<string, unknown>>,
    context: SyncExecutionContext
  ): Promise<SyncAdapterResult>;
}
