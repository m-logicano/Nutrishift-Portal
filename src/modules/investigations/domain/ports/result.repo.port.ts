import type { ExtractionErrorDetail } from '@/modules/ai/structured-extractor.types';
import type {
  EntryOrigin,
  InvestigationDomain,
  InvestigationResultStatus,
} from '../investigation.enums';
import type {
  BiomarkerTrendSeries,
  DiscriminatedInvestigationPayload,
  InvestigationEhrSyncStatus,
  InvestigationObservationRecord,
  InvestigationResultDocumentRecord,
  InvestigationResultRecord,
} from '../result.types';
import type { VerificationAuditSnapshot } from '../verification-audit';

export interface CreateResultDocumentEntry {
  readonly documentId: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly contentSha256: string;
  readonly pageOrder: number;
  readonly uploadedBy: string;
}

export interface IInvestigationResultRepository {
  hasDuplicateContentHash(
    tenantId: string,
    patientId: string,
    contentSha256: string
  ): Promise<InvestigationResultDocumentRecord | null>;
  createResultWithDocuments(params: {
    tenantId: string;
    orderId: string | null;
    patientId: string;
    domain: InvestigationDomain;
    entryOrigin: EntryOrigin;
    status: InvestigationResultStatus;
    aiProfileKey: string | null;
    performingCenter: string | null;
    reportDate: string | null;
    documents: readonly CreateResultDocumentEntry[];
    createdBy: string;
  }): Promise<InvestigationResultRecord>;
  findById(tenantId: string, resultId: string): Promise<InvestigationResultRecord | null>;
  listByPatient(
    tenantId: string,
    patientId: string,
    filter?: { domain?: InvestigationDomain; verifiedOnly?: boolean }
  ): Promise<readonly InvestigationResultRecord[]>;
  listByOrder(tenantId: string, orderId: string): Promise<readonly InvestigationResultRecord[]>;
  listQueue(
    tenantId: string,
    filter: {
      statuses?: readonly InvestigationResultStatus[];
      domain?: InvestigationDomain;
      criticalOnly?: boolean;
      limit?: number;
    }
  ): Promise<readonly InvestigationResultRecord[]>;
  updateExtractionDraftWithOptimisticLock(params: {
    tenantId: string;
    resultId: string;
    expectedVersion: number;
    status: 'preliminary' | 'extraction_failed';
    aiProfileKey: string | null;
    performingCenter: string | null;
    reportDate: string | null;
    extractedPayload: DiscriminatedInvestigationPayload | null;
    extractionError: ExtractionErrorDetail | null;
    counts: {
      abnormalCount: number;
      criticalCount: number;
      ambiguousCount: number;
      unitMismatchCount: number;
    };
  }): Promise<InvestigationResultRecord>;
  linkToOrderWithOptimisticLock(params: {
    tenantId: string;
    resultId: string;
    expectedVersion: number;
    orderId: string;
  }): Promise<InvestigationResultRecord>;
  verifyWithOptimisticLock(params: {
    tenantId: string;
    resultId: string;
    expectedVersion: number;
    nextStatus: 'final' | 'amended';
    performingCenter: string | null;
    reportDate: string;
    verifiedPayload: DiscriminatedInvestigationPayload;
    verificationAudit: VerificationAuditSnapshot;
    ehrSyncStatus: InvestigationEhrSyncStatus;
    counts: {
      abnormalCount: number;
      criticalCount: number;
      ambiguousCount: number;
      unitMismatchCount: number;
    };
    verifiedBy: string;
    verifiedAt: string;
  }): Promise<InvestigationResultRecord>;
  updateEhrSyncStatus(params: {
    tenantId: string;
    resultId: string;
    ehrSyncStatus: InvestigationEhrSyncStatus;
  }): Promise<InvestigationResultRecord>;
}

export interface IInvestigationObservationsRepository {
  replaceForVerifiedResult(params: {
    tenantId: string;
    resultId: string;
    patientId: string;
    observedAt: string;
    observations: readonly Omit<InvestigationObservationRecord, 'id' | 'tenantId' | 'resultId' | 'patientId' | 'observedAt'>[];
  }): Promise<void>;
  getPatientTrends(params: {
    tenantId: string;
    patientId: string;
    analyteCodes?: readonly string[];
    fromDate?: string;
    toDate?: string;
  }): Promise<readonly BiomarkerTrendSeries[]>;
  listObservationsByResult(
    tenantId: string,
    resultId: string
  ): Promise<readonly InvestigationObservationRecord[]>;
}
