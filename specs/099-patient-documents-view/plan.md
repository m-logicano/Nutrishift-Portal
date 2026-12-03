# Implementation Plan: Patient Profile Documents View (Upload, Categorization & Search)

**Branch**: `099-patient-documents-view` | **Date**: 2026-12-03 | **Spec**: [specs/099-patient-documents-view/spec.md](spec.md)

**Input**: Feature specification from `/specs/099-patient-documents-view/spec.md`

---

## Summary

Fix the Patient Profile Documents section (`/admin/patients/[id]?section=documents`) across UI, Server Actions, ERPNext queries, and storage services:
1. Replace the misplaced InBody capture trigger in `PatientDocumentsGrid.tsx` (Feature 090 T024) with an in-context `"رفع مستند"` trigger (also wired in `PatientProfileHeaderActions.tsx` pending user confirmation) that opens a `react-hook-form` + `zodResolver` multi-file `PatientDocumentUploadDialog` pre-bound to `patientId`, supporting per-file category assignment and editable searchable display titles (`File.file_name`, extension preserved).
2. Add `updateDocumentCategoryService` and `updateDocumentCategoryAction` so staff can assign or re-categorize existing documents inline, with cache tag invalidation and `document.categorize` audit logging; fix `updateDocumentStatusService` so approving non-`Diet Plan` documents never dispatches `diet_plan_ready` emails; sync `clinic-settings.types.ts` `documentCategories` defaults to `STORAGE_CONFIG.CATEGORIES`.
3. Add client-side search, category filter pills (including an `uncategorized` bucket for legacy/null records), status filter, chronological sort toggle, in-app `DocumentPreviewDialog`, and `ApproveDocumentBtn` inside `PatientDocumentsGrid.tsx`, backed by pure helpers (`document-view-helpers.ts`) and an expanded `getPatientFiles` query (`limit_page_length=200`, verified Frappe `File` columns only, excluding unprovisioned `description`).
4. Fix stale bundle re-hydration by configuring `cache: 'no-store'` in `PatientProfileWorkspace.fetchSectionsBundle` and connecting `onDocumentsChanged` + `PATIENT_PROFILE_CONFIG.events.refreshRequested`, while hardening bilingual AR/EN copy in `STORAGE_COPY`, `FileDropzone`, `DocumentPreviewDialog`, `ApproveDocumentBtn`, and `patient-profile.{ar,en}.ts`.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16 (App Router), React 19
**Primary Dependencies**: `react-hook-form`, `@hookform/resolvers/zod`, Zod, Lucide React, shadcn/ui (`Dialog`, `Card`, `Badge`, `Button`, `Input`)
**Storage**: ERPNext Healthcare v15 (`File` DocType, `is_private = 1`) via REST API + Next.js tag cache (`patient-${patientId}`, `doctype-file`)
**Testing**: Vitest (`environment: 'node'`, `react-dom/server` `renderToStaticMarkup`, `pnpm test`)
**Target Platform**: Node.js runtime (Next.js Server Actions + API Route `/api/admin/patients/[id]/sections` + React Client Components)
**Project Type**: Next.js full-stack web application
**Performance Goals**: Zero full-page reloads on upload/categorize/review; 0ms client-side search and filtering across up to 200 historical patient documents
**Constraints**: Query only verified Frappe `File` fields (never `description`); enforce 15 MB image / 25 MB PDF bounds consistently on client and server; no `any`; functions ≤ 20 lines; max nesting depth 3; AR + EN copy parity
**Scale/Scope**: Single-patient document view up to `PATIENT_FILES_LIMIT = 200` files, multi-file upload queue up to `MAX_BATCH_UPLOAD_FILES = 10` files

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Fail Loud (Never Silent Fallbacks)**: **PASS** — `updateDocumentCategoryService` throws `FileNotFoundError` / `StorageUpstreamError` with full context; `PatientDocumentsGrid` displays explicit error alerts on failed category updates; batch uploads retain failed files and surface per-file errors; a 200-file truncation banner surfaces when `files.length >= PATIENT_FILES_LIMIT`.
- **II. No Hardcoded Values (Centralized Configuration & Copy)**: **PASS** — `PATIENT_FILES_LIMIT`, `MAX_BATCH_UPLOAD_FILES`, size limits, and canonical `CATEGORIES` reside in `src/config/storage.ts`; `clinic-settings.types.ts` uses `[...STORAGE_CONFIG.CATEGORIES]`; all UI labels and error strings reside in `src/copy/storage.ts` (`ar` + `en`) and `src/copy/patient-profile.{ar,en}.ts`.
- **III. Plan Before Act**: **PASS** — Full `spec.md`, `research.md`, `data-model.md`, `contracts/patient-documents.contract.ts`, and `quickstart.md` generated prior to editing source code.
- **IV. Non-Destructive External Integration**: **PASS** — Uses standard Frappe `File` columns (`name`, `file_name`, `file_url`, `file_category`, `custom_document_status`, `file_size`, `owner`, `creation`); avoids querying unprovisioned `description` column on `File`.
- **V. SOLID Architecture & View-Component Separation**: **PASS** — Pure filter/sort/format helpers live in `document-view-helpers.ts`, business mutations live in `src/modules/storage/application/`, Server Actions live in `src/actions/storage.ts`, reusable UI widgets remain in `src/components/`, and Tab 3 remains inside the authorized single-patient dossier workspace (`PatientProfileWorkspace`).
- **VI. Strict Type Safety & Boundary Validation**: **PASS** — Strict TypeScript with zero `any`; all form values (`zodResolver`), `FormData` parsing, ERPNext responses (`ClinicalFileSchema`), and Server Actions validate via Zod.
- **VII. Test-Driven Verification & Quality Gate**: **PASS** — Unit tests for `document-category.service.ts`, `document-status.service.ts`, `parse-upload-form.ts`, `document-view-helpers.ts`, and SSR component tests for `PatientDocumentsGrid` planned alongside `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

*Post-Phase 1 Re-Check*: All Phase 1 artifacts (`data-model.md`, `contracts/patient-documents.contract.ts`, `quickstart.md`) uphold Constitution Principles I–VII with zero boundary or schema violations.

---

## Project Structure

### Documentation (this feature)

```text
specs/099-patient-documents-view/
├── spec.md                                     # Feature specification & acceptance criteria
├── plan.md                                     # This implementation plan
├── research.md                                 # Phase 0 root-cause audit & architectural decisions
├── data-model.md                               # Phase 1 entities, schemas & state transitions
├── quickstart.md                               # Phase 1 validation scenarios
└── contracts/
    └── patient-documents.contract.ts           # Phase 1 TypeScript interfaces
```

### Source Code (repository root)

```text
src/
├── config/
│   └── storage.ts                                                # Add PATIENT_FILES_LIMIT (200), MAX_BATCH_UPLOAD_FILES (10)
├── copy/
│   ├── storage.ts                                                # Add STORAGE_COPY.en + getStorageCopy(locale)
│   ├── patient-profile.ar.ts                                     # Expand subRoutes.documents Arabic copy
│   └── patient-profile.en.ts                                     # Expand subRoutes.documents English copy
├── lib/
│   └── erpnext/
│       ├── types.ts                                              # Extend ClinicalFileSchema (custom_document_status, file_size, owner)
│       └── services.ts                                           # Update getPatientFiles fields + limit_page_length=200
├── modules/
│   ├── admin/
│   │   └── clinic-settings.types.ts                              # Align documentCategories default to STORAGE_CONFIG.CATEGORIES
│   └── storage/
│       └── application/
│           ├── document-category.service.ts                      # [NEW] updateDocumentCategoryService + audit + cache invalidation
│           ├── document-status.service.ts                        # Guard diet-plan notification by file_category === 'Diet Plan'
│           ├── file-access-policy.ts                             # Include file_category on StoredFileMetadataSchema
│           ├── parse-upload-form.ts                              # Support optional displayName preserving original extension
│           └── __tests__/
│               ├── document-category.service.test.ts             # [NEW]
│               ├── document-status.service.test.ts               # [NEW]
│               └── parse-upload-form.test.ts                     # Extend with displayName preservation test
├── actions/
│   └── storage.ts                                                # Add updateDocumentCategoryAction
├── components/
│   ├── storage/
│   │   └── FileDropzone.tsx                                      # Locale support, 15MB image bound check, optional multiple mode
│   └── admin/
│       ├── DocumentPreviewDialog.tsx                             # Add locale support via getStorageCopy
│       ├── ApproveDocumentBtn.tsx                                # Add locale support + onDecision callback
│       └── patients/
│           ├── PatientDocumentUploadDialog.tsx                   # [NEW] RHF + zodResolver multi-file upload & categorization modal
│           ├── PatientDocumentsGrid.tsx                          # Search, category/status filters, sort, inline categorize, preview, upload
│           ├── PatientProfileHeaderActions.tsx                   # Open PatientDocumentUploadDialog in-context (pending user sign-off)
│           ├── documents/
│           │   ├── document-view-helpers.ts                      # [NEW] Pure filter, sort, normalization & size helpers
│           │   └── __tests__/
│           │       └── document-view-helpers.test.ts             # [NEW]
│           └── __tests__/
│               └── PatientDocumentsGrid.test.tsx                 # [NEW] SSR render tests
└── views/
    └── admin/
        └── patients/
            └── PatientProfileWorkspace.tsx                       # cache: 'no-store' + pass patientName & onDocumentsChanged
```

**Structure Decision**: Extends the existing `src/modules/storage/` application layer, `src/actions/storage.ts`, and `src/components/admin/patients/` widget tree while placing pure client-side filtering helpers in `src/components/admin/patients/documents/document-view-helpers.ts`. Keeps `PatientDocumentsGrid` as a reusable widget inside `PatientProfileWorkspace`.

---

## Complexity Tracking

> No Constitution violations; table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| — | — | — |
