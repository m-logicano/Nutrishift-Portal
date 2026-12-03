# Tasks: Patient Profile Documents View (Upload, Categorization & Search)

**Input**: Design documents from `specs/099-patient-documents-view/`
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/patient-documents.contract.ts`, `quickstart.md`

**Tests**: Co-located Vitest unit and SSR (`react-dom/server` `renderToStaticMarkup`) tests are included per Constitution Principle VII (`environment: 'node'`).

**Organization**: Tasks are grouped by user story (`US1`, `US2`, `US3`) so each story can be implemented and validated independently.

---

## Phase 1: Setup (Shared Configuration & Category Alignment)

**Purpose**: Establish centralized storage limits and eliminate category drift before modifying services or UI.

- [X] T001 Add `PATIENT_FILES_LIMIT: 200` and `MAX_BATCH_UPLOAD_FILES: 10` under `STORAGE_CONFIG.DEFAULTS` in `src/config/storage.ts`
- [X] T002 [P] Align `ClinicDefaultsSchema.documentCategories` default in `src/modules/admin/clinic-settings.types.ts` to `[...STORAGE_CONFIG.CATEGORIES]` (replacing stale `'Medical Report'` with canonical `STORAGE_CONFIG.CATEGORIES`)

---

## Phase 2: Foundational (ERPNext Projections, Bilingual Copy & Cache-Safe Workspace)

**Purpose**: Core types, ERPNext `File` retrieval, bilingual AR/EN dictionaries, and cache-busting bundle refresh required by all user stories.

**⚠️ CRITICAL**: Complete this phase before starting US1, US2, or US3.

- [X] T003 [P] Extend `ClinicalFileSchema` in `src/lib/erpnext/types.ts` with optional nullable verified `File` fields (`custom_document_status`, `file_size`, `owner`)
- [X] T004 Update `getPatientFiles` in `src/lib/erpnext/services.ts` (depends on T001, T003) to request verified columns `["name","file_name","file_url","file_category","custom_document_status","file_size","owner","creation"]` (never querying unprovisioned `description`) and append `&limit_page_length=${STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT}`
- [X] T005 [P] Add `STORAGE_COPY.en` and `getStorageCopy(locale?: AdminUiLocale)` helper in `src/copy/storage.ts` keeping existing `STORAGE_COPY.ar` callers intact
- [X] T006 [P] Expand `subRoutes.documents` in `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts` with localized strings for upload CTAs, multi-file queue labels, search placeholder, category/status filters, sort toggle, `'uncategorized'` fallback, 200-file truncation banner, and inline category update errors
- [X] T007 [P] Update `fetchSectionsBundle` in `src/views/admin/patients/PatientProfileWorkspace.tsx` to pass `{ cache: 'no-store', signal }` so client section refreshes bypass browser HTTP cache

---

## Phase 3: User Story 1 - In-Context File Upload & Categorization on Patient Profile (Priority: P1) 🎯 MVP

**Goal**: Replace the misplaced InBody capture trigger in Tab 3 (`المستندات`) and header link with an in-context multi-file `PatientDocumentUploadDialog` (`react-hook-form` + `zodResolver`) supporting editable searchable display titles and per-file categorization.

**Independent Test**: Render `PatientDocumentsGrid` and `PatientDocumentUploadDialog` for `PAT-2026-000009`, upload PDF/image files with custom `displayTitle` and `category` via `uploadDocumentAction`, and verify extension preservation, size-bound enforcement (15 MB images / 25 MB PDFs), and immediate bundle refresh via `onDocumentsChanged` / `refreshRequested`.

### Tests for User Story 1

- [X] T008 [P] [US1] Extend `src/modules/storage/application/__tests__/parse-upload-form.test.ts` to verify optional `displayName` overrides display filename while preserving original `path.extname(file.name)` and rejects invalid metadata loudly
- [X] T009 [P] [US1] Create `src/components/admin/patients/__tests__/PatientDocumentUploadDialog.test.tsx` testing batch form schema constraints (`items` length `1..10`, `displayTitle` max 120 chars, `DocumentCategorySchema` values, `'approved' | 'pending_review'` status) and AR/EN SSR dialog rendering (schema extracted to `src/components/admin/patients/documents/document-upload.schema.ts`)

### Implementation for User Story 1

- [X] T010 [P] [US1] Update `parseUploadFormData` in `src/modules/storage/application/parse-upload-form.ts` to read optional `displayName` from `FormData` and preserve the uploaded file's original extension before passing `fileName` to `uploadDocumentService`
- [X] T011 [P] [US1] Update `src/components/storage/FileDropzone.tsx` to accept optional `locale?: AdminUiLocale`, enforce `STORAGE_CONFIG.MAX_IMAGE_FILE_SIZE_BYTES` (15 MB) on images vs `MAX_CLINICAL_FILE_SIZE_BYTES` (25 MB) on PDFs using `getStorageCopy(locale).errors.fileTooLargeWithLimit`, and add optional `multiple?: boolean` and `onFilesSelect?: (files: File[]) => void` without breaking existing single-file props
- [X] T012 [US1] Create `src/components/admin/patients/PatientDocumentUploadDialog.tsx` (depends on T010, T011; modularized with `document-upload.schema.ts`, `document-upload-batch.ts`, and `QueuedUploadRow.tsx`) using `react-hook-form`, `useWatch`, `@hookform/resolvers/zod`, and `formatZodError` with pre-bound `patientId`/`patientName`, multi-file queue (`1..10` files), editable `displayTitle` (max 120 chars) + per-file `DocumentCategory` selector, `'approved' | 'pending_review'` status selector, partial-failure retention with loud error surfacing, `onSuccess()` callback, and `PATIENT_PROFILE_CONFIG.events.refreshRequested` dispatch
- [X] T013 [US1] Update `src/components/admin/patients/PatientDocumentsGrid.tsx` (depends on T012) to remove `PatientInBodyCaptureModal` and `"تسجيل قياس جديد / استيراد CSV"`, add `patientName?: string` and `onDocumentsChanged?: () => void` props, add `"رفع مستند"` upload triggers in the card header and empty state, and open `PatientDocumentUploadDialog`
- [X] T014 [US1] Wire `patientName={profile.patient_name || profile.name}` and `onDocumentsChanged={() => void handleRefreshBundle()}` into `PatientDocumentsGrid` in `src/views/admin/patients/PatientProfileWorkspace.tsx`, and update `src/components/admin/patients/PatientProfileHeaderActions.tsx` to open `PatientDocumentUploadDialog` in-context for the active `patientId` (depends on T012, T013)

**Checkpoint**: User Story 1 is functional and independently testable — clinicians can upload and categorize single or multiple documents in context without leaving `/admin/patients/[id]`.

---

## Phase 4: User Story 2 - Categorizing & Reviewing Existing Patient Documents (Priority: P1)

**Goal**: Enable 1-click inline category reassignment on existing patient documents with audit logging and cache invalidation, plus safe approval/rejection controls that never dispatch `diet_plan_ready` emails for non-Diet-Plan files.

**Independent Test**: Invoke `updateDocumentCategoryAction(documentId, patientId, category)` and verify Zod validation, ERPNext `PUT`, cache tag invalidation, `document.categorize` audit entry, and loud 404/upstream errors; invoke `updateDocumentStatusService` on a `Lab Test / InBody` file and assert `dispatchDietPlanNotification` is skipped.

### Tests for User Story 2

- [X] T015 [P] [US2] Create `src/modules/storage/application/__tests__/document-category.service.test.ts` covering `DocumentCategorySchema` validation, `erpnext.put`, `invalidatePatientFileCache`, `document.categorize` audit log, `FileNotFoundError` on 404, and `StorageUpstreamError` (plus Server Action boundary tests in `src/actions/__tests__/storage.test.ts`)
- [X] T016 [P] [US2] Create `src/modules/storage/application/__tests__/document-status.service.test.ts` verifying `dispatchDietPlanNotification` triggers only when `status === 'approved'` and `file_category === 'Diet Plan'`

### Implementation for User Story 2

- [X] T017 [P] [US2] Create `src/modules/storage/application/document-category.service.ts` implementing `updateDocumentCategoryService` (`UpdateDocumentCategoryInputSchema`, `erpnext.put('/api/resource/File/...')`, 404 `FileNotFoundError` / `StorageUpstreamError`, `invalidatePatientFileCache`, `logAudit` with `action: 'document.categorize'`)
- [X] T018 [P] [US2] Add `file_category` to `StoredFileMetadataSchema` in `src/modules/storage/application/file-access-policy.ts` and update `updateDocumentStatusService` in `src/modules/storage/application/document-status.service.ts` to inspect `fetchStoredFileMetadata(documentId, 0)` and call `dispatchDietPlanNotification` only when `file_category === 'Diet Plan'`
- [X] T019 [US2] Add `updateDocumentCategoryAction(documentId, patientId, category, previousCategory?)` in `src/actions/storage.ts` (depends on T017) guarded by `requireStaff(...STORAGE_CONFIG.ACCESS.AUTH_STAFF_ROLES)` with `revalidateDocumentPaths(patientId)`, and add `locale?: AdminUiLocale` + `onDecision?: (status: 'approved' | 'rejected') => void` props to `src/components/admin/ApproveDocumentBtn.tsx`
- [X] T020 [US2] Enhance document cards in `src/components/admin/patients/PatientDocumentsGrid.tsx` and `src/components/admin/patients/documents/PatientDocumentCard.tsx` (depends on T013, T019) with localized category badges, an inline `DocumentCategory` selector wired to `updateDocumentCategoryAction` (with saving indicator and loud error banner), lifecycle status badges, and `ApproveDocumentBtn` when `custom_document_status === 'pending_review'`

**Checkpoint**: User Story 2 is functional and independently testable — existing documents can be categorized inline and reviewed safely without false notifications.

---

## Phase 5: User Story 3 - Searching, Filtering & Previewing Previous Documents (Priority: P1)

**Goal**: Provide instant client-side search, category pills, status filtering, chronological sorting, truncation visibility, and localized in-app modal preview across up to 200 historical patient documents.

**Independent Test**: Run `document-view-helpers.test.ts` and `PatientDocumentsGrid.test.tsx` verifying search across filename, category labels, uploader, and `DD/MM/YYYY` / `YYYY-MM-DD` dates, legacy/null `'uncategorized'` normalization, status filter, `newest`/`oldest` sort, 200-file truncation banner, and `DocumentPreviewDialog` rendering.

### Tests for User Story 3

- [X] T021 [P] [US3] Create `src/components/admin/patients/documents/__tests__/document-view-helpers.test.ts` covering `resolveDocumentCategoryBucket` (including `null`, `''`, and legacy `'Medical Report'`), `resolveDocumentLifecycleStatus` (`null` -> `'approved'`), `computeCategoryCounts`, `filterAndSortPatientDocuments` (query, category, status, sort order), and `formatFileSizeLabel`
- [X] T022 [P] [US3] Create `src/components/admin/patients/__tests__/PatientDocumentsGrid.test.tsx` using `renderToStaticMarkup` to verify search toolbar, category pill counts, empty state vs filtered-empty reset, 200-file truncation banner, inline category control, preview/download actions, and absence of `PatientInBodyCaptureModal`

### Implementation for User Story 3

- [X] T023 [P] [US3] Create `src/components/admin/patients/documents/document-view-helpers.ts` implementing pure helper functions (`<= 20` lines each): `resolveDocumentCategoryBucket`, `resolveDocumentLifecycleStatus`, `computeCategoryCounts`, `filterAndSortPatientDocuments`, and `formatFileSizeLabel`
- [X] T024 [P] [US3] Update `src/components/admin/DocumentPreviewDialog.tsx` to accept optional `locale?: AdminUiLocale` using `getStorageCopy(locale)` and localized category badges
- [X] T025 [US3] Integrate search input + clear (`X`) button, category filter pills with live counts (`'all'`, `STORAGE_CONFIG.CATEGORIES`, conditional `'uncategorized'`), lifecycle status filter, sort toggle (`'newest' | 'oldest'`), filtered-empty state with `Clear filters`, 200-file limit notice (`files.length >= STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT`), file-size & uploader metadata, and `DocumentPreviewDialog` trigger via `PatientDocumentsToolbar.tsx` and `PatientDocumentsGrid.tsx` (depends on T020, T023, T024)

**Checkpoint**: All three user stories work end-to-end and are independently verified.

---

## Phase 6: Polish & Verification Gate

**Purpose**: Cross-suite regression verification, Spec 090 documentation sync, and mandatory production quality gate.

- [X] T026 Verify existing regression suites (`src/app/admin/patients/[id]/__tests__/patient-routes.test.ts`, `src/app/api/admin/patients/[id]/sections/__tests__/route.test.ts`, `test/admin-clinic-defaults.test.ts`, `test/admin-settings-reorg.test.ts`) pass without regressions and document Tab 3 supersession of `090` T024 in `specs/090-inbody-collective-import/tasks.md`
- [X] T027 Execute validation scenarios in `specs/099-patient-documents-view/quickstart.md` and run the verification gate (`pnpm lint`, `pnpm type-check`, `pnpm test` [14 targeted suites 58/58 passed; full suite 375/378 passed with 3 pre-existing unrelated failures], `pnpm build` passed)
