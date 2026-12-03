# Phase 0 Research: Patient Profile Documents View (Upload, Categorization & Search)

**Feature**: `099-patient-documents-view` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

---

## 1. Root-Cause Audit of Current Implementation

Inspection of `/admin/patients/[id]?section=documents` (`src/views/admin/patients/PatientProfileWorkspace.tsx`, `src/components/admin/patients/PatientDocumentsGrid.tsx`, `src/components/admin/patients/PatientProfileHeaderActions.tsx`, and `src/modules/storage/`) surfaced seven concrete issues:

1. **Miswired Action in Tab 3 (`PatientDocumentsGrid.tsx`)**:
   - Feature `090-inbody-collective-import` (Task T024) added `PatientInBodyCaptureModal` (`"تسجيل قياس جديد / استيراد CSV"`) inside `PatientDocumentsGrid.tsx`. That replaced any document upload affordance on the `المستندات` tab, even though InBody already has its dedicated Tab 6 (`قياسات InBody` → `PatientInBodyQuickCapture.tsx`) and an entry point inside `PatientAppointmentsList.tsx`.
2. **Header Button Leaves Patient Context (`PatientProfileHeaderActions.tsx`)**:
   - The top `"رفع مستند"` button is a `<Link href="/admin/documents">`, routing staff away from `/admin/patients/[id]` and forcing them to search for the patient again in `UploadDocumentForm`.
3. **Silent 20-Document Truncation & Missing Metadata (`getPatientFiles` in `src/lib/erpnext/services.ts`)**:
   - `getPatientFiles` queries `/api/resource/File` without `limit_page_length`, so Frappe/ERPNext defaults to **20 rows**—silently hiding older historical patient documents from search.
   - `getPatientFiles` requests only `["name","file_name","file_url","file_category","creation"]`, omitting `custom_document_status`, `file_size`, and `owner`.
4. **No Re-Categorization Service or Action (`src/modules/storage/`, `src/actions/storage.ts`)**:
   - `document-status.service.ts` exists for `custom_document_status` transitions, but there is no service or Server Action to update `file_category` on an existing `File` record.
5. **Category Drift in `ClinicDefaults` (`src/modules/admin/clinic-settings.types.ts`)**:
   - `STORAGE_CONFIG.CATEGORIES` (`src/config/storage.ts`) defines `['Diet Plan', 'Lab Test / InBody', 'Radiology & Scans', 'Prescription', 'General Document']`, whereas `clinic-settings.types.ts` defaults `documentCategories` to `'Medical Report'` instead of `'Radiology & Scans'`. Selecting `'Medical Report'` in `/admin/documents` (`UploadDocumentForm`) fails `DocumentCategorySchema` validation on submit.
6. **Stale Client Cache & False Approval Notification**:
   - `PatientDocumentsGrid.tsx` calls `router.refresh()`, which refreshes only the Server Component (`getPatientProfile`) and does **not** reload `bundle.documents` inside `PatientProfileWorkspace.tsx`.
   - `PatientProfileWorkspace.fetchSectionsBundle` calls `fetch(url, { signal })` without `cache: 'no-store'`.
   - `updateDocumentStatusService` (`src/modules/storage/application/document-status.service.ts`) calls `dispatchDietPlanNotification(patientId, tenantId)` unconditionally whenever `status === 'approved'`, sending `"Diet Plan Ready"` emails when staff approve labs, scans, or general files.
7. **Arabic-Only Shared Widgets & Client/Server Size Mismatch**:
   - `STORAGE_COPY` (`src/copy/storage.ts`), `FileDropzone.tsx`, `DocumentPreviewDialog.tsx`, and `ApproveDocumentBtn.tsx` only support Arabic copy (`STORAGE_COPY.ar`) and inline Arabic strings, conflicting with Spec 079 locale hardening (`locale: AdminUiLocale`).
   - `uploadDocumentService` enforces `MAX_IMAGE_FILE_SIZE_BYTES` (15 MB) for images and `MAX_CLINICAL_FILE_SIZE_BYTES` (25 MB) for PDFs, whereas `FileDropzone.tsx` checks 25 MB for all files.

---

## 2. Architecture & Design Decisions

### Decision 1: Verified ERPNext `File` Columns Only (No `description` Query)
- **Decision**: Query only verified Frappe `File` fields in `getPatientFiles`: `["name","file_name","file_url","file_category","custom_document_status","file_size","owner","creation"]`, and do **not** read or write `description` on `File`.
- **Rationale**: Per `specs/018-storage-and-file-management/data-model.md`, Frappe v15 `File` does not define a `description` column unless a Custom Field is explicitly provisioned. Querying an unprovisioned column in `fields=[...]` throws MariaDB `Unknown column 'tabFile.description'` on live ERPNext.
- **Alternatives Considered**: Writing/reading `File.description` like `src/actions/clinic-plans.ts` (`086`). Rejected for `getPatientFiles` because an unprovisioned column breaks all patient document loading on ERPNext; instead, clinicians can customize `displayName` stored in `File.file_name` (via `sanitizeFileName`, preserving the extension) so phone/WhatsApp uploads (`IMG_1234.jpg`) get clear searchable Arabic/English titles without schema changes.

### Decision 2: Client-Side Instant Search & Filtering Over 200-Record Window
- **Decision**: Increase `getPatientFiles` retrieval to `STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT` (`200`) and perform pure, client-side filtering & sorting in `document-view-helpers.ts` (mirroring `PatientAssessmentsToolbar.tsx` + `assessment-view-helpers.ts`), displaying an informational notice if `files.length >= 200`.
- **Rationale**: `PatientProfileWorkspace` already caches all secondary sections in memory (`bundle.documents`) for 0ms tab switching (Spec 078 / Architectural Error #001 Rule 1). Client-side filtering across ≤200 patient records gives instant feedback across `file_name`, localized category labels, raw `file_category`, `owner`, and formatted `DD/MM/YYYY` / `YYYY-MM-DD` dates without extra ERPNext round-trips per keystroke.
- **Alternatives Considered**: Server-side ERPNext `like` queries on every keystroke. Rejected due to multi-second latency on each search keystroke and inability to match localized Arabic category names (`خطة غذائية` for `'Diet Plan'`) in ERPNext SQL.

### Decision 3: Multi-File Upload Modal Built with `react-hook-form` + `zodResolver`
- **Decision**: Build `PatientDocumentUploadDialog.tsx` using `react-hook-form` + `@hookform/resolvers/zod` + `formatZodError` (per `.agents/rules/code-patterns.md §Form Pattern`), supporting multi-file queuing via an optional `multiple` / `onFilesSelect` extension on `FileDropzone.tsx`, with per-file `displayName` (extension-preserved) and `category`.
- **Rationale**: Clinicians frequently upload several lab sheets or scans in one visit. Keeping existing `FileDropzone` single-file props intact preserves 100% compatibility with `UploadDocumentForm`, `UploadPlanDialog`, and `PatientUploadDocumentModal` (and existing mocked tests).

### Decision 4: Dedicated `updateDocumentCategoryService` + Conditional Diet-Plan Email Guard
- **Decision**: Add `updateDocumentCategoryService` (`src/modules/storage/application/document-category.service.ts`) + `updateDocumentCategoryAction` (`src/actions/storage.ts`) with `document.categorize` audit logging and `invalidatePatientFileCache(patientId)`. In `updateDocumentStatusService`, fetch file metadata via `fetchStoredFileMetadata` (extended with `file_category`) so `dispatchDietPlanNotification` fires only when `file_category === 'Diet Plan'`.
- **Rationale**: Preserves Single Responsibility (Constitution V) and prevents misleading patients with diet-plan notifications when staff approve uploaded lab or radiology files.

### Decision 5: Zero-Reload Refresh via `onDocumentsChanged` + `cache: 'no-store'` + Window Event
- **Decision**: Pass `cache: 'no-store'` in `PatientProfileWorkspace.fetchSectionsBundle`, wire `onDocumentsChanged={() => void handleRefreshBundle()}` into `PatientDocumentsGrid`, and dispatch `PATIENT_PROFILE_CONFIG.events.refreshRequested` from `PatientDocumentUploadDialog` so uploads from either Tab 3 or the persistent profile header immediately update both the document cards and the `المستندات` badge count.
- **Rationale**: Aligns with the existing event-bus architecture used by `PatientProfileRefreshButton` and `PatientAssessmentsPanel` (`PATIENT_PROFILE_CONFIG.events.refreshRequested`), avoiding full-page reloads or stale browser cache reads.

### Decision 6: Vitest Node Environment Test Strategy
- **Decision**: Follow the repository's `vitest.config.ts` (`environment: 'node'`, `server-only` alias) by placing all filter/search/size/validation logic in pure TypeScript modules (`document-view-helpers.ts`, `document-category.service.ts`, `document-status.service.ts`, `parse-upload-form.ts`) and testing React views (`PatientDocumentsGrid`, `PatientDocumentUploadDialog`) via `react-dom/server` `renderToStaticMarkup` alongside `patient-routes.test.ts`.
- **Rationale**: Matches existing test suites (`PatientAssessmentsPanel.test.tsx`, `PatientInBodyCaptureModal.test.tsx`, `patient-routes.test.ts`).

---

## 3. Open Scope Options Documented for User Sign-Off

The following optional scope items do not block core Phase 1 design and are clearly surfaced for confirmation before task execution:
1. **Header `"رفع مستند"` button (`PatientProfileHeaderActions.tsx`)**: Planned default replaces `<Link href="/admin/documents">` with an inline trigger opening `PatientDocumentUploadDialog` for the active patient (can remain a link if preferred).
2. **Global `/admin/documents` Vault (`DocumentsVaultTable.tsx`)**: Planned scope covers Patient Profile Documents (`PatientDocumentsGrid`) and shared storage services/widgets; search/category filters on `/admin/documents` can be added as an extension if requested.
3. **Archive / Delete actions on Tab 3**: Planned scope covers upload, inline categorization, approve/reject, preview, and download; archive (`status = 'archived'`) or delete confirmation can be added if requested.
