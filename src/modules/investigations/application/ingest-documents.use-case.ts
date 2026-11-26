import crypto from 'node:crypto';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import { uploadDocumentService } from '@/modules/storage/application/upload-document.service';
import { publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import type { EntryOrigin, InvestigationDomain } from '../domain/investigation.enums';
import type { IInvestigationOrderRepository } from '../domain/ports/order.repo.port';
import type {
  CreateResultDocumentEntry,
  IInvestigationResultRepository,
} from '../domain/ports/result.repo.port';
import type { InvestigationResultRecord } from '../domain/result.types';
import { investigationOrderRepository } from '../infrastructure/repositories/investigation-order.repo';
import { investigationResultRepository } from '../infrastructure/repositories/investigation-result.repo';

export class DuplicateInvestigationDocumentError extends Error {
  constructor(
    public readonly existingResultId: string,
    public readonly contentSha256: string
  ) {
    super('An identical diagnostic document has already been uploaded for this patient.');
    this.name = 'DuplicateInvestigationDocumentError';
  }
}

export interface IngestFileInput {
  readonly fileBuffer: Buffer;
  readonly fileName: string;
  readonly mimeType?: string;
}

export interface IngestDocumentsInput {
  readonly tenantId: string;
  readonly patientId: string;
  readonly orderId: string | null;
  readonly domain: InvestigationDomain;
  readonly entryOrigin: EntryOrigin;
  readonly files: readonly IngestFileInput[];
  readonly performingCenter?: string | null;
  readonly reportDate?: string | null;
  readonly actor: {
    readonly userId?: string;
    readonly email: string;
    readonly role: 'patient' | 'doctor' | 'dietitian' | 'receptionist' | 'admin' | 'system';
  };
}

export interface IngestDocumentsDeps {
  readonly resultRepo?: IInvestigationResultRepository;
  readonly orderRepo?: IInvestigationOrderRepository;
  readonly uploadDoc?: typeof uploadDocumentService;
  readonly publishEvent?: typeof publishDomainEvent;
  readonly audit?: (entry: AuditEntry) => Promise<void>;
}

/**
 * Ingests ordered (`clinic_order`) or direct (`ad_hoc_external`) diagnostic files,
 * enforces patient-level SHA-256 deduplication, stores encrypted private files,
 * transitions order state if linked, and emits `investigations.document_uploaded`.
 */
export async function ingestInvestigationDocuments(
  input: IngestDocumentsInput,
  deps: IngestDocumentsDeps = {}
): Promise<InvestigationResultRecord> {
  if (input.files.length === 0) {
    throw new Error('At least one diagnostic file is required for ingestion.');
  }
  if (input.entryOrigin === 'ad_hoc_external' && input.orderId !== null) {
    throw new Error('Ad-hoc external uploads must have orderId = null.');
  }
  if (input.entryOrigin === 'clinic_order' && !input.orderId) {
    throw new Error('Clinic order ingestion requires a valid orderId.');
  }

  const resultRepo = deps.resultRepo ?? investigationResultRepository;
  const orderRepo = deps.orderRepo ?? investigationOrderRepository;
  const uploadDoc = deps.uploadDoc ?? uploadDocumentService;
  const emit = deps.publishEvent ?? publishDomainEvent;
  const audit = deps.audit ?? logAudit;

  const hashes = input.files.map((file) =>
    crypto.createHash('sha256').update(file.fileBuffer).digest('hex')
  );

  // Guard intra-batch and cross-result duplicates before writing storage objects
  if (new Set(hashes).size !== hashes.length) {
    throw new DuplicateInvestigationDocumentError('batch', hashes[0] ?? '');
  }
  for (const hash of hashes) {
    const existing = await resultRepo.hasDuplicateContentHash(
      input.tenantId,
      input.patientId,
      hash
    );
    if (existing) {
      throw new DuplicateInvestigationDocumentError(existing.resultId, hash);
    }
  }

  let linkedOrder = null;
  if (input.orderId) {
    linkedOrder = await orderRepo.findById(input.tenantId, input.orderId);
    if (!linkedOrder) {
      throw new Error(`Investigation order "${input.orderId}" not found.`);
    }
    if (linkedOrder.patientId !== input.patientId) {
      throw new Error('Patient mismatch between uploaded files and investigation order.');
    }
  }

  const category = INVESTIGATIONS_CONFIG.upload.domainDocumentCategories[input.domain];
  const uploadedEntries: CreateResultDocumentEntry[] = [];

  for (const [index, file] of input.files.entries()) {
    const stored = await uploadDoc({
      tenantId: input.tenantId,
      fileBuffer: file.fileBuffer,
      fileName: file.fileName,
      patientId: input.patientId,
      category,
      status: 'pending_review',
      notes: input.orderId
        ? `External investigation upload for order ${linkedOrder?.orderNumber ?? input.orderId}`
        : `Ad-hoc external investigation upload (${input.domain})`,
      actor: input.actor,
    });
    uploadedEntries.push({
      documentId: stored.id,
      fileName: stored.fileName,
      mimeType: file.mimeType ?? stored.mimeType,
      fileSizeBytes: file.fileBuffer.length,
      contentSha256: hashes[index] ?? '',
      pageOrder: index,
      uploadedBy: input.actor.userId ?? input.actor.email,
    });
  }

  const result = await resultRepo.createResultWithDocuments({
    tenantId: input.tenantId,
    orderId: input.orderId,
    patientId: input.patientId,
    domain: input.domain,
    entryOrigin: input.entryOrigin,
    status: 'awaiting_document',
    aiProfileKey: INVESTIGATIONS_CONFIG.ai.defaultProfileKey,
    performingCenter: input.performingCenter ?? null,
    reportDate: input.reportDate ?? null,
    documents: uploadedEntries,
    createdBy: input.actor.userId ?? input.actor.email,
  });

  if (linkedOrder && (linkedOrder.status === 'ordered' || linkedOrder.status === 'awaiting_document')) {
    await orderRepo.transitionStatusWithOptimisticLock({
      tenantId: input.tenantId,
      orderId: linkedOrder.id,
      expectedVersion: linkedOrder.version,
      nextStatus: 'document_uploaded',
      itemStatusUpdates: linkedOrder.items.map((item) => ({ itemId: item.id, status: 'uploaded' })),
    });
  }

  await emit(
    'investigations.document_uploaded',
    {
      resultId: result.id,
      patientId: result.patientId,
      orderId: result.orderId,
      domain: result.domain,
      entryOrigin: result.entryOrigin,
      documentCount: uploadedEntries.length,
    },
    input.tenantId
  );

  await audit({
    actor: input.actor.email,
    actorRole: input.actor.role,
    action: 'investigations.document.ingest',
    targetType: 'InvestigationResult',
    targetId: result.id,
    metadata: {
      patientId: result.patientId,
      orderId: result.orderId,
      entryOrigin: result.entryOrigin,
      fileCount: uploadedEntries.length,
    },
  });

  return result;
}
