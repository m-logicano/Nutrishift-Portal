# Phase 1 Data Model: Patient Profile Documents View

**Feature**: `099-patient-documents-view` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

---

## 1. Domain Entities & Projections

### 1.1 `ClinicalFile` (ERPNext `File` Read Projection)

Extended in `src/lib/erpnext/types.ts` using verified Frappe `File` columns only:

| Field | TypeScript / Zod Type | ERPNext `File` Column | Notes |
|---|---|---|---|
| `name` | `string` | `name` | Primary key / document ID used by `/api/storage/files/[fileId]` |
| `file_name` | `string` | `file_name` | UTF-8 display name (searchable; editable at upload via `displayName`) |
| `file_url` | `string` | `file_url` | Private storage path (`/private/files/...`) |
| `file_category` | `string \| null \| undefined` | `file_category` | Canonical `DocumentCategory` or legacy/null string |
| `custom_document_status` | `string \| null \| undefined` | `custom_document_status` | `'pending_review' \| 'approved' \| 'rejected' \| 'archived'` |
| `file_size` | `number \| null \| undefined` | `file_size` | File size in bytes |
| `owner` | `string \| null \| undefined` | `owner` | Uploader identifier/email in ERPNext |
| `attached_to_doctype` | `string \| null \| undefined` | `attached_to_doctype` | `'Patient'` |
| `attached_to_name` | `string \| null \| undefined` | `attached_to_name` | Target `patientId` |
| `is_private` | `number \| null \| undefined` | `is_private` | `1` for patient privacy isolation |
| `creation` | `string \| undefined` | `creation` | MariaDB timestamp (`YYYY-MM-DD HH:mm:ss`) |

### 1.2 `DocumentCategoryFilter` & `PatientDocumentsFilterState`

Pure view-model state in `src/components/admin/patients/documents/document-view-helpers.ts`:

```typescript
export type DocumentCategoryFilter = 'all' | DocumentCategory | 'uncategorized';
export type DocumentStatusFilter = 'all' | DocumentLifecycleStatus;
export type DocumentSortOrder = 'newest' | 'oldest';

export interface PatientDocumentsFilterState {
  readonly searchQuery: string;
  readonly category: DocumentCategoryFilter;
  readonly status: DocumentStatusFilter;
  readonly sortOrder: DocumentSortOrder;
}
```

### 1.3 `UpdateDocumentCategoryInput`

Validated input boundary for `updateDocumentCategoryService` (`src/modules/storage/application/document-category.service.ts`):

```typescript
export const UpdateDocumentCategoryInputSchema = z.object({
  documentId: z.string().trim().min(1),
  patientId: z.string().trim().min(1),
  category: DocumentCategorySchema,
  previousCategory: z.string().trim().optional(),
});
```

### 1.4 `PatientDocumentBatchUploadFormValues`

Validated `react-hook-form` + `zodResolver` form schema for `PatientDocumentUploadDialog.tsx`:

```typescript
export interface QueuedUploadFileItem {
  readonly id: string;
  readonly file: File;
  readonly displayTitle: string; // Base title without extension
  readonly extension: string;    // Original file extension (e.g. '.pdf', '.jpg')
  readonly category: DocumentCategory;
}
```

Constraints:
- `items`: `z.array(QueuedUploadItemSchema).min(1).max(STORAGE_CONFIG.DEFAULTS.MAX_BATCH_UPLOAD_FILES)`
- `defaultCategory`: `DocumentCategorySchema`
- `status`: `z.enum(['approved', 'pending_review'])`
- `displayTitle`: trimmed non-empty display stem (`max 120` chars), combined with original `extension` before `FormData` append (`displayName`) so `sanitizeFileName` preserves MIME/extension alignment.

---

## 2. State Transitions & Side Effects

### 2.1 Document Categorization Flow
1. User changes category on card (`DocumentCategorySchema` value).
2. `updateDocumentCategoryAction` enforces `requireStaff(...STORAGE_CONFIG.ACCESS.AUTH_STAFF_ROLES)`.
3. `updateDocumentCategoryService` sends `PUT /api/resource/File/${encodeURIComponent(documentId)}` with `{ file_category: category }`.
4. On ERPNext 404 → throws `FileNotFoundError`; on other HTTP/network errors → throws `StorageUpstreamError`.
5. Calls `invalidatePatientFileCache(patientId)` (`patient-${patientId}` and `doctype-file` tags) and writes `logAudit` (`action: 'document.categorize'`).
6. Action calls `revalidateDocumentPaths(patientId)` (`/admin/documents` & `/admin/patients/${patientId}`).
7. UI invokes `onDocumentsChanged()` → `PatientProfileWorkspace.handleRefreshBundle()` (`fetch(..., { cache: 'no-store' })`).

### 2.2 Document Approval Flow (Fixed Notification Rule)
1. User clicks Approve / Reject on a `pending_review` document (`ApproveDocumentBtn`).
2. `updateDocumentStatusService` fetches `fetchStoredFileMetadata(documentId)` (or reads `file_category` alongside status update).
3. Updates `custom_document_status` in ERPNext, invalidates cache, and writes `document.approve` / `document.reject` audit log.
4. `dispatchDietPlanNotification(patientId, tenantId)` runs **only when** `status === 'approved' && fileMeta.file_category === 'Diet Plan'`.
5. `ApproveDocumentBtn` invokes `onDecision?.(status)` → `PatientDocumentsGrid` triggers `onDocumentsChanged()`.

### 2.3 Legacy / Uncategorized Category Normalization
- If `file.file_category` is `null`, `''`, or not present in `STORAGE_CONFIG.CATEGORIES` (for example legacy `'Medical Report'`), `resolveDocumentCategoryBucket(file.file_category)` returns `'uncategorized'` for filter matching while displaying the raw non-empty label (or localized `defaultCategory` fallback when empty) on the card badge.
