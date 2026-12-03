# Feature Specification: Patient Profile Documents View (Upload, Categorization & Search)

**Feature Branch**: `099-patient-documents-view`
**Created**: 2026-12-03
**Status**: Draft
**Input**: User description: "Fix `/admin/patients/[id]?section=documents` view: allow uploading patient files and categorizing them directly in context, support re-categorizing existing documents, and provide search and filtering for previous patient documents."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - In-Context File Upload & Categorization on Patient Profile (Priority: P1)

As a clinic administrator, receptionist, or dietitian viewing `/admin/patients/[id]?section=documents`, I want a direct `"رفع مستند"` (`Upload Document`) action inside the Documents section (and patient header) that opens a patient-bound upload modal where I can drop one or multiple PDF/image files, assign each file a descriptive display title and clinical category (`Diet Plan`, `Lab Test / InBody`, `Radiology & Scans`, `Prescription`, `General Document`), choose initial lifecycle status (`approved` or `pending_review`), and see the uploaded documents immediately without leaving the patient's chart or refreshing the whole page.

**Why this priority**: Currently, Tab 3 (`PatientDocumentsGrid.tsx`) has no document upload action at all—it displays a misplaced `"تسجيل قياس جديد / استيراد CSV"` InBody capture button (from Feature 090 T024), while the header `"رفع مستند"` link navigates away to `/admin/documents` and loses patient context.

**Independent Test**: Render `PatientDocumentsGrid` and `PatientDocumentUploadDialog` for `PAT-2026-000009`, submit a PDF/image with a custom display title and category via `uploadDocumentAction`, and verify `uploadDocumentService` persists private ERPNext `File` metadata (`is_private: 1`, sanitized storage filename, preserved UTF-8 `file_name`, `file_category`, `custom_document_status`), invalidates patient file cache, and triggers `onDocumentsChanged` (`handleRefreshBundle` with `cache: 'no-store'`).

**Acceptance Scenarios**:

1. **Given** staff opens `/admin/patients/[id]?section=documents`, **When** viewing the `المستندات` card header and empty state, **Then** the misplaced `"تسجيل قياس جديد / استيراد CSV"` InBody button is absent and a `"رفع مستند"` (`Upload Document`) button opens `PatientDocumentUploadDialog` pre-bound to `patientId`.
2. **Given** staff drops one or more valid files (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`) into `PatientDocumentUploadDialog`, **When** customizing a file's display title (e.g. `تحليل صورة دم` for `IMG_4021.jpg`) and category (`Lab Test / InBody`), **Then** client validation enforces size bounds (15 MB images, 25 MB PDFs) via `react-hook-form` + `zodResolver`, uploads each file via `uploadDocumentAction`, preserves the original file extension, and refreshes the patient's Documents list and tab counter immediately.
3. **Given** one file in a multi-file upload batch fails validation or upstream ERPNext persistence, **When** submission completes, **Then** the UI surfaces the exact error loudly, removes only succeeded files from the queue, and retains failed items for retry without silent swallowing.

---

### User Story 2 - Categorizing & Reviewing Existing Patient Documents (Priority: P1)

As a clinician reviewing a patient's file history, I want every document card to show its localized category and lifecycle status (`approved`, `pending_review`, `rejected`, `archived`), allow 1-click inline category reassignment for previously uploaded or uncategorized documents, and allow approving or rejecting `pending_review` patient uploads without sending false `"Diet Plan Ready"` emails for non-diet-plan files.

**Why this priority**: Patient self-service uploads and historical attachments often arrive as generic or misclassified documents. Clinicians need fast inline categorization and safe clinical review.

**Independent Test**: Invoke `updateDocumentCategoryAction(documentId, patientId, category)` and verify Zod validation (`DocumentCategorySchema`), `PUT /api/resource/File/{id}` (`file_category`), cache invalidation (`invalidatePatientFileCache`), `document.categorize` audit logging, and loud error surfacing on 404 or upstream failure. Invoke `updateDocumentStatusService` on a `Lab Test / InBody` file and verify `dispatchDietPlanNotification` is NOT called.

**Acceptance Scenarios**:

1. **Given** an existing document in `PatientDocumentsGrid` with `file_category = null` or `'General Document'`, **When** staff selects `'Radiology & Scans'` in the card's inline category selector, **Then** `updateDocumentCategoryAction` persists `file_category = 'Radiology & Scans'`, records an audit log entry, refreshes the patient sections bundle, and updates category pill counters.
2. **Given** a `pending_review` document in `PatientDocumentsGrid`, **When** staff clicks Approve via `ApproveDocumentBtn`, **Then** `custom_document_status` updates to `'approved'`, `onDecision` triggers section refresh, and `dispatchDietPlanNotification` fires **only** if `file_category === 'Diet Plan'`.
3. **Given** ERPNext returns HTTP 404 or 500 during inline category change, **When** `updateDocumentCategoryAction` fails, **Then** an explicit localized error alert renders in `PatientDocumentsGrid` and the card reverts to its persisted category.

---

### User Story 3 - Searching, Filtering & Previewing Previous Documents (Priority: P1)

As a clinician during a consultation, I want to search across all historical documents attached to the patient (up to 200 files instead of ERPNext's 20-record default) by filename/display title, category, uploader, or date, filter by category pills and lifecycle status, sort chronologically (`Newest First` / `Oldest First`), and preview PDFs/images in-modal via `DocumentPreviewDialog`.

**Why this priority**: Currently `PatientDocumentsGrid` has zero search/filter controls, lacks an in-app preview modal, and `getPatientFiles` silently stops at ERPNext's default 20-row page limit, hiding older clinical history.

**Independent Test**: Render `PatientDocumentsGrid` with files across multiple categories, statuses, upload dates, and an uncategorized legacy item; exercise `filterAndSortPatientDocuments` with text queries (Arabic/English filename, formatted `DD/MM/YYYY` date, uploader, localized category), category pills, status filter, and sort toggle, and verify matching items and empty-filter reset behavior.

**Acceptance Scenarios**:

1. **Given** a patient has up to 200 attached `File` records in ERPNext, **When** `getPatientFiles(patientId)` executes, **Then** it requests `limit_page_length=200` and includes `custom_document_status`, `file_size`, and `owner` alongside `name`, `file_name`, `file_url`, `file_category`, and `creation`.
2. **Given** documents exist across categories and dates, **When** staff types a search query (filename, Arabic/English category label, uploader email, or `DD/MM/YYYY` date) or clicks a category filter pill or status filter, **Then** the displayed grid and filtered count update immediately and a `"Clear filters"` action appears when zero items match.
3. **Given** staff clicks the Preview button on a PDF or image card, **When** `DocumentPreviewDialog` opens, **Then** the file renders inline via `/api/storage/files/[fileId]?action=view` with localized AR/EN controls and zoom support for images.

---

### Edge Cases

- **Unverified `File.description` column**: Standard Frappe v15 `File` does not guarantee a `description` column; `getPatientFiles` MUST NOT query `description` in `fields=[...]` to avoid MariaDB `Unknown column` errors. Searchable custom labels are persisted via `File.file_name` (`displayName` preserving extension).
- **Legacy or null `file_category` values** (e.g., `null`, `''`, or `'Medical Report'` from older `ClinicDefaults`): Must map gracefully to a localized `'uncategorized'` filter bucket (or display the raw label safely) instead of disappearing from category filters.
- **Image vs. PDF size bounds**: Images enforce `MAX_IMAGE_FILE_SIZE_BYTES` (15 MB) and PDFs enforce `MAX_CLINICAL_FILE_SIZE_BYTES` (25 MB) identically on both `FileDropzone` and `uploadDocumentService`.
- **200-file retrieval ceiling**: When `files.length >= STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT` (200), `PatientDocumentsGrid` renders an explicit informational notice rather than silently implying all historical documents are shown.
- **Browser HTTP cache on client refresh**: `PatientProfileWorkspace.fetchSectionsBundle` uses `cache: 'no-store'` so bundle refreshes after uploads, category updates, or approvals never read stale browser-cached JSON.
- **Bilingual AR/EN parity**: All new and shared storage components (`PatientDocumentsGrid`, `PatientDocumentUploadDialog`, `FileDropzone`, `DocumentPreviewDialog`, `ApproveDocumentBtn`) honor `locale: AdminUiLocale` without hardcoded Arabic-only strings.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `STORAGE_CONFIG` in `src/config/storage.ts` MUST define `PATIENT_FILES_LIMIT: 200` and `MAX_BATCH_UPLOAD_FILES: 10`, and `ClinicDefaultsSchema.documentCategories` in `src/modules/admin/clinic-settings.types.ts` MUST default to `[...STORAGE_CONFIG.CATEGORIES]`.
- **FR-002**: `ClinicalFileSchema` (`src/lib/erpnext/types.ts`) and `getPatientFiles` (`src/lib/erpnext/services.ts`) MUST fetch verified ERPNext `File` fields (`name`, `file_name`, `file_url`, `file_category`, `custom_document_status`, `file_size`, `owner`, `creation`) with `limit_page_length=${STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT}`.
- **FR-003**: `parseUploadFormData` (`src/modules/storage/application/parse-upload-form.ts`) MUST support an optional `displayName` field that overrides the display filename while preserving the uploaded file's original extension.
- **FR-004**: `updateDocumentCategoryService` (`src/modules/storage/application/document-category.service.ts`) and `updateDocumentCategoryAction` (`src/actions/storage.ts`) MUST validate `DocumentCategorySchema`, update `File.file_category` in ERPNext, fail loud on 404/upstream errors, invalidate `patient-${patientId}` & `doctype-file` cache tags, revalidate paths, and write `document.categorize` audit logs.
- **FR-005**: `updateDocumentStatusService` (`src/modules/storage/application/document-status.service.ts`) MUST dispatch `dispatchDietPlanNotification` only when `status === 'approved'` AND the `File` record's `file_category === 'Diet Plan'`.
- **FR-006**: `STORAGE_COPY` (`src/copy/storage.ts`) MUST expose both `ar` and `en` dictionaries via `getStorageCopy(locale)`, and `patient-profile.{ar,en}.ts` MUST centralize all `subRoutes.documents` UI copy.
- **FR-007**: `PatientDocumentUploadDialog` (`src/components/admin/patients/PatientDocumentUploadDialog.tsx`) MUST use `react-hook-form` + `zodResolver` + `formatZodError`, support multi-file queue upload with per-file `displayName` + `category`, pre-bind `patientId`, and invoke `onSuccess` + `PATIENT_PROFILE_CONFIG.events.refreshRequested`.
- **FR-008**: `PatientDocumentsGrid` (`src/components/admin/patients/PatientDocumentsGrid.tsx`) MUST remove `PatientInBodyCaptureModal`, add `"رفع مستند"` upload triggers, render search/category/status/sort filters backed by pure helpers in `document-view-helpers.ts`, render inline category reassignment (`updateDocumentCategoryAction`), lifecycle badges, `ApproveDocumentBtn`, `DocumentPreviewDialog`, and authenticated download links.
- **FR-009**: `PatientProfileWorkspace.tsx` MUST fetch `/api/admin/patients/[id]/sections` with `cache: 'no-store'` and pass `patientName` and `onDocumentsChanged` to `PatientDocumentsGrid`.
- **FR-010**: *(Configurable pending user confirmation)* `PatientProfileHeaderActions.tsx` opens `PatientDocumentUploadDialog` directly for the active patient instead of navigating away to `/admin/documents` (default planned behavior unless user prefers keeping the link).

### Key Entities

- **ClinicalFile** (`src/lib/erpnext/types.ts`): ERPNext `File` projection attached to `Patient`, including `name`, `file_name`, `file_url`, `file_category`, `custom_document_status`, `file_size`, `owner`, `creation`.
- **PatientDocumentsFilterState** (`document-view-helpers.ts`): Client-side filter/sort model (`searchQuery`, `category`, `status`, `sortOrder`).
- **QueuedUploadItem** (`PatientDocumentUploadDialog.tsx`): Client upload item pairing a validated `File`, editable `displayName`, `category`, and upload result state (`pending | uploading | success | error`).

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Staff on `/admin/patients/[id]?section=documents` can upload one or multiple categorized documents without leaving the page, and the documents list + tab count refresh immediately with zero full-page reload.
- **SC-002**: Staff can reassign any existing document's category inline with persistence verified across reload and an immutable `document.categorize` audit log entry.
- **SC-003**: Staff can search across up to 200 historical patient documents by filename/title, category, uploader, or `DD/MM/YYYY` date, filter by category/status, and preview PDFs/images in-modal.
- **SC-004**: Approving non-`Diet Plan` documents never triggers a `diet_plan_ready` email notification.
- **SC-005**: Full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) passes with zero errors and zero warnings.
