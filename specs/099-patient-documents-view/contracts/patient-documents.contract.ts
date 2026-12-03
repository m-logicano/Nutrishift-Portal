/**
 * Interface Contracts: Patient Profile Documents View (Upload, Categorization & Search)
 * Feature: 099-patient-documents-view
 */

import type { AdminUiLocale } from '@/config/locale';
import type { ClinicalFile } from '@/lib/erpnext/types';
import type {
  DocumentCategory,
  DocumentLifecycleStatus,
} from '@/modules/storage/domain/storage.types';

export interface UpdateDocumentCategoryServiceInputContract {
  readonly documentId: string;
  readonly patientId: string;
  readonly category: DocumentCategory;
  readonly previousCategory?: string;
  readonly actor: {
    readonly email: string;
    readonly role: string;
  };
}

export type DocumentCategoryFilterContract = 'all' | DocumentCategory | 'uncategorized';
export type DocumentStatusFilterContract = 'all' | DocumentLifecycleStatus;
export type DocumentSortOrderContract = 'newest' | 'oldest';

export interface PatientDocumentsFilterStateContract {
  readonly searchQuery: string;
  readonly category: DocumentCategoryFilterContract;
  readonly status: DocumentStatusFilterContract;
  readonly sortOrder: DocumentSortOrderContract;
}

export interface PatientDocumentsGridPropsContract {
  readonly files: readonly ClinicalFile[];
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
  readonly patientName?: string;
  readonly onDocumentsChanged?: () => void;
}

export interface PatientDocumentUploadDialogPropsContract {
  readonly patientId: string;
  readonly patientName?: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onSuccess?: () => void;
  readonly locale?: AdminUiLocale;
}

export interface PatientDocumentsActionResponseContract<T = unknown> {
  readonly success: boolean;
  readonly data?: T;
  readonly error?: string;
}
