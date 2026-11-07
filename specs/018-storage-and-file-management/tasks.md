---
description: "Task list for Comprehensive Clinical Storage and File Management System"
---

# Tasks: Comprehensive Clinical Storage and File Management System

**Input**: Design documents from `/specs/018-storage-and-file-management/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `.specify/memory/constitution.md`  
**Tests**: Automated tests included per Constitution Principle VII (`pnpm test`).  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.  

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Exact file paths included in all descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, domain types, storage contracts, and centralized configuration.

- [x] T001 [P] Create storage configuration in `src/config/storage.ts` with allowed MIME types (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`), size limits (max 25MB clinical docs, max 15MB images), magic byte signatures, and canonical categories (`Diet Plan`, `Lab Test / InBody`, `Radiology & Scans`, `Prescription`, `General Document`).
- [x] T002 [P] Create Arabic copy and localized error strings in `src/copy/storage.ts` covering upload success/failure, invalid file types, file size exceeded, authorization alerts, and status badges (`قيد التدقيق`, `معتمد`, `مرفوض`, `مؤرشف`).
- [x] T003 [P] Create storage provider interface in `src/modules/storage/domain/storage-provider.interface.ts` defining `IStorageProvider`, `StoredFileDescriptor`, and method contracts for `upload`, `getStream`, and `delete`.
- [x] T004 [P] Create domain entities and Zod boundary schemas in `src/modules/storage/domain/storage.types.ts` defining `ClinicalDocument`, `DocumentCategorySchema` with enum values `'Diet Plan' | 'Lab Test / InBody' | 'Radiology & Scans' | 'Prescription' | 'General Document'`, `DocumentLifecycleStatusSchema` with values `'pending_review' | 'approved' | 'rejected' | 'archived'`, `AllowedMimeTypeSchema`, `UploadFileMetadataSchema` with constraints (`patientId` min 3 max 64, `notes` max 500 chars), and `DocumentFilterSchema`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core validation utilities and physical storage adapters that MUST be complete before ANY user story can be implemented.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T005 [P] Implement zero-dependency magic byte sniffer in `src/lib/storage/magic-bytes.ts` verifying file headers against hex signatures: PDF (`25 50 44 46`), JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), and WebP (`RIFF...WEBP`), throwing explicit validation errors for spoofed extensions or malicious scripts.
- [x] T006 [P] Create unit tests for magic byte sniffer in `test/modules/storage/magic-bytes.test.ts` testing valid PDF/PNG/JPEG buffers, corrupted headers, and extension-mismatched files.
- [x] T007 [P] Implement safe filename generator in `src/lib/storage/sanitize-filename.ts` creating sanitized ASCII storage filenames with timestamp/UUID suffixes while preserving original UTF-8 Arabic titles in display metadata.
- [x] T008 Implement ERPNext private storage adapter in `src/modules/storage/infrastructure/erpnext-storage.provider.ts` implementing `IStorageProvider` using Frappe's `/api/method/upload_file` (multipart/form-data with `is_private = 1`), authenticated streaming download via admin token, and private file deletion.
- [x] T009 [P] Implement in-memory/local storage provider in `src/modules/storage/infrastructure/local-storage.provider.ts` implementing `IStorageProvider` for isolated unit and integration test execution.
- [x] T010 [P] Create storage provider integration tests in `test/modules/storage/storage-provider.test.ts` verifying upload, stream retrieval, and deletion contracts against local and mock providers.

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Secure Staff Binary Upload with Category & Instant Notification (Priority: P1) 🎯 MVP

**Goal**: Clinical staff can drag and drop or select binary files (PDF/images up to 25MB), assign patient, category, and approval status, store privately in ERPNext (`is_private = 1`), and trigger patient notifications.

**Independent Test**: Upload a test PDF via `/admin/documents`, verify it is stored privately in ERPNext via `/api/method/upload_file`, verify `is_private: 1`, verify an audit log is written, and verify the patient receives a notification if approved.

### Tests for User Story 1 ⚠️

- [x] T011 [P] [US1] Create unit and service tests in `test/modules/storage/upload-document.service.test.ts` verifying upload validation, size bounds enforcement, `is_private = 1` tagging, audit logging (`document.upload`), and diet plan notification triggering.

### Implementation for User Story 1

- [x] T012 [US1] Implement upload orchestration service in `src/modules/storage/application/upload-document.service.ts` validating magic bytes and size, delegating to `IStorageProvider`, persisting custom metadata (`file_category`, `custom_document_status`) on ERPNext `File`, logging audit action `document.upload`, and dispatching diet plan notifications when `status === 'approved'`.
- [x] T013 [US1] Implement upload Server Action in `src/actions/storage.ts` and multipart Route Handler in `src/app/api/storage/upload/route.ts` requiring staff authentication (`admin`, `receptionist`, `doctor`, `dietitian`) and validating payload via `UploadFileMetadataSchema`.
- [x] T014 [P] [US1] Create reusable drag-and-drop file component in `src/components/storage/FileDropzone.tsx` with accessible drop area, drag-hover visual state, file picker fallback, client-side MIME/size validation, and animated upload progress bar.
- [x] T015 [US1] Refactor staff document upload form in `src/components/admin/UploadDocumentForm.tsx` to embed `FileDropzone`, replace raw `fileUrl` text input with binary file state, connect to `uploadDocumentAction`, and handle success/error state using Arabic copy from `src/copy/storage.ts`.
- [x] T016 [US1] Update central admin documents vault page in `src/app/admin/documents/page.tsx` to incorporate the updated upload form, fetch documents via `listVaultDocuments`, and render category badges and private proxy links.

**Checkpoint**: User Story 1 is fully functional and testable as an MVP. Staff can upload real files directly into private storage.

---

## Phase 4: User Story 2 - Authenticated Streaming & Secure File Access (Priority: P1)

**Goal**: Provide an authenticated Next.js proxy route `/api/storage/files/[fileId]` that streams private ERPNext files to authorized doctors and patients with strict RBAC/ownership verification, security headers, and audit trails.

**Independent Test**: Unauthenticated requests to `/api/storage/files/[fileId]` return 401; requests by a different patient return 403; requests by the owning patient or staff return 200 with streamed binary content, `nosniff`, and sandbox headers.

### Tests for User Story 2 ⚠️

- [x] T017 [P] [US2] Create proxy authorization tests in `test/modules/storage/file-proxy-auth.test.ts` verifying 401 for unauthenticated requests, 403 for cross-patient file access attempts, and 200 with proper headers for staff and file-owning patients.

### Implementation for User Story 2

- [x] T018 [US2] Implement secure file streaming service in `src/modules/storage/application/get-file-stream.service.ts` resolving File metadata from ERPNext, validating access permissions (staff role OR `attached_to_name === session.user.patientId`), streaming binary chunks from `IStorageProvider`, and recording audit entries (`document.view` for inline, `document.download` for attachment).
- [x] T019 [US2] Implement streaming proxy Route Handler in `src/app/api/storage/files/[fileId]/route.ts` invoking `getFileStreamService`, setting security headers (`X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`), and handling `action=view` (`Content-Disposition: inline`) vs `action=download` (`Content-Disposition: attachment`).
- [x] T020 [US2] Update patient details clinical files tab in `src/components/admin/PatientDetailsTabs.tsx` to route file views and downloads through the secure proxy `/api/storage/files/[fileId]` rather than direct raw URLs.
- [x] T021 [US2] Secure digital product delivery in `src/app/api/portal/library/[itemCode]/access/route.ts` to stream files through the authenticated proxy instead of performing public 307 redirects to bare ERPNext URLs.

**Checkpoint**: User Stories 1 and 2 work together. Private clinical files are securely uploaded, stored privately, and streamed through authorized proxy endpoints with zero data leakage.

---

## Phase 5: User Story 3 - Patient Portal Self-Service Upload (Priority: P2)

**Goal**: Empower active patients to upload past lab results, InBody sheets, and medical records from the patient dashboard with automatic `pending_review` status and clinical review workflows.

**Independent Test**: Log in as a patient on the portal, upload an InBody report scan (PDF/PNG), verify it appears with status `pending_review` in the patient dashboard and admin vault, and verify staff can approve/reject it.

### Tests for User Story 3 ⚠️

- [x] T022 [P] [US3] Create patient upload tests in `test/modules/storage/patient-upload.test.ts` verifying that patient uploads automatically enforce `status: 'pending_review'`, bind to the session patient ID, and reject unauthorized patient ID spoofing.

### Implementation for User Story 3

- [x] T023 [US3] Implement patient self-service upload Server Action `uploadPatientSelfServiceAction` in `src/actions/storage.ts` extracting `patientId` strictly from authenticated session, validating allowed patient categories (`Lab Test / InBody`, `Prescription`, `General Document`), and forcing `status: 'pending_review'`.
- [x] T024 [P] [US3] Create patient upload modal component in `src/components/portal/PatientUploadDocumentModal.tsx` with Arabic instructions, category selection, and `FileDropzone`.
- [x] T025 [US3] Integrate self-service document upload into `src/components/portal/UnifiedPortalApp.tsx` and `src/app/page.tsx` adding the upload button and displaying patient files with `pending_review` / `approved` status badges and secure proxy links.
- [x] T026 [US3] Implement document review application service in `src/modules/storage/application/document-status.service.ts` and `updateDocumentStatusAction` in `src/actions/storage.ts` allowing doctors and dietitians to approve or reject pending patient files with optional review notes.
- [x] T027 [US3] Update document review button in `src/components/admin/ApproveDocumentBtn.tsx` to support both approval and rejection workflows with optimistic UI updates and cache revalidation.

**Checkpoint**: User Stories 1, 2, and 3 are functional. Patients can upload their own medical records, and staff can review, approve, or reject them.

---

## Phase 6: User Story 4 - Multi-Format Download & In-Browser Preview Modal (Priority: P2)

**Goal**: Provide an in-browser preview modal allowing staff and patients to preview PDFs and images inline without opening new unauthenticated tabs or triggering abrupt file downloads.

**Independent Test**: Click preview on a PDF or image row in admin documents or patient portal; verify an in-browser modal dialog opens rendering the document with zoom/print controls without leaving the portal.

### Implementation for User Story 4

- [x] T028 [P] [US4] Create in-browser document preview modal in `src/components/admin/DocumentPreviewDialog.tsx` supporting responsive multi-page PDF rendering via authenticated inline proxy URL, zoomable/pan lightbox for JPEG/PNG/WebP images, and explicit download button.
- [x] T029 [US4] Integrate preview modal trigger in `src/app/admin/documents/page.tsx` and `src/components/admin/PatientDetailsTabs.tsx` replacing external blank-tab links with `DocumentPreviewDialog` triggers.
- [x] T030 [US4] Integrate preview modal into patient portal files view in `src/components/portal/UnifiedPortalApp.tsx` enabling patients to preview their diet plans and lab tests inline inside the portal.

**Checkpoint**: All user stories (US1 through US4) are fully functional and integrated.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Backward compatibility cleanup, documentation, and rigorous verification gates.

- [x] T031 [P] Refactor legacy vault module in `src/modules/admin/document-vault.ts` and `src/actions/admin.ts` to delegate to `src/modules/storage/` application services with clear `@deprecated` annotations.
- [x] T032 [P] Update architectural documentation in `project-docs/storage-architecture.md` describing the `IStorageProvider` abstraction, private streaming proxy, and security mechanisms.
- [x] T033 Execute manual quickstart validation scenarios defined in `specs/018-storage-and-file-management/quickstart.md` and verify audit log entries in ERPNext/Redis.
- [x] T034 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build` ensuring zero lint warnings, zero type errors, all tests green, and successful production build.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately.
- **Foundational (Phase 2)**: Depends on Setup (Phase 1) completion — **BLOCKS all user stories**.
- **User Story 1 (Phase 3 - P1)**: Depends on Foundational (Phase 2) completion. Delivers MVP binary upload.
- **User Story 2 (Phase 4 - P1)**: Depends on Foundational (Phase 2) completion. Can run in parallel with or immediately after US1.
- **User Story 3 (Phase 5 - P2)**: Depends on US1 (upload services) and US2 (proxy streaming).
- **User Story 4 (Phase 6 - P2)**: Depends on US2 (proxy streaming).
- **Polish (Phase 7)**: Depends on all desired user stories being complete.

### User Story Completion Order

```mermaid
graph TD
    P1[Phase 1: Setup] --> P2[Phase 2: Foundational]
    P2 --> US1[Phase 3: US1 - Staff Binary Upload (MVP)]
    P2 --> US2[Phase 4: US2 - Secure Streaming Proxy]
    US1 --> US3[Phase 5: US3 - Patient Self-Service Upload]
    US2 --> US3
    US2 --> US4[Phase 6: US4 - In-Browser Preview Modal]
    US3 --> Polish[Phase 7: Polish & Verification Gate]
    US4 --> Polish
```

---

## Parallel Opportunities

### Phase 1 (Setup)
- `T001` (config), `T002` (copy), `T003` (interface), and `T004` (schemas) touch completely different files and can be executed in parallel.

### Phase 2 (Foundational)
- `T005` (magic bytes) + `T006` (magic byte tests) can run in parallel with `T007` (filename sanitizer) and `T009` (local storage provider).

### User Story 1 (Phase 3)
- `T011` (upload tests) and `T014` (`FileDropzone.tsx`) can run in parallel before integrating into `T015` (`UploadDocumentForm.tsx`).

### User Story 2 (Phase 4)
- `T017` (proxy tests) and `T020` (`PatientDetailsTabs.tsx`) can run in parallel.

---

## Implementation Strategy

### MVP First (Phases 1, 2, and 3)
1. Complete Phase 1 (Setup: config, copy, interfaces, schemas).
2. Complete Phase 2 (Foundational: magic bytes sniffer, sanitizer, ERPNext private storage adapter).
3. Complete Phase 3 (User Story 1: binary upload service, `FileDropzone`, updated `UploadDocumentForm`).
4. **STOP and VALIDATE**: Upload a real PDF from `/admin/documents`, verify `is_private: 1` in ERPNext, verify audit log, and verify notification. **MVP Delivered.**

### Incremental Delivery
1. Add Phase 4 (User Story 2) to eliminate the 403 authorization bug and secure all file access.
2. Add Phase 5 (User Story 3) for patient self-service upload.
3. Add Phase 6 (User Story 4) for seamless in-browser PDF/image preview.
4. Run Phase 7 (Polish & Verification Gate) before final merge.
