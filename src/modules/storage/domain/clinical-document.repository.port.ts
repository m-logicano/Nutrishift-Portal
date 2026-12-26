import type {
  DocumentCategory,
  DocumentLifecycleStatus,
  DocumentSource,
} from '@/config/storage';
import type { ClinicalFile } from '@/lib/erpnext/types';
import type { StoredFileMetadata } from '../application/file-access-policy';

export interface ClinicalDocumentListQuery {
  readonly patientId?: string;
  readonly category?: DocumentCategory;
  readonly status?: DocumentLifecycleStatus;
  readonly source?: DocumentSource;
  readonly limit?: number;
  readonly revalidateSeconds?: number;
  readonly extraTags?: readonly string[];
}

/**
 * Single repository port for clinical File metadata reads (DIP/ISP).
 * Keeps ERPNext File as the single source of truth while isolating raw queries.
 */
export interface IClinicalDocumentRepository {
  listByPatient(patientId: string, category?: DocumentCategory): Promise<ClinicalFile[]>;
  listVault(query?: ClinicalDocumentListQuery): Promise<ClinicalFile[]>;
  findById(fileId: string, revalidateSeconds?: number): Promise<StoredFileMetadata>;
}
