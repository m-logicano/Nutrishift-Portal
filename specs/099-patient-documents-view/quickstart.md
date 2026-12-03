# Quickstart Validation Guide: Patient Profile Documents View

**Feature**: `099-patient-documents-view` | **Date**: 2026-12-03

---

## Prerequisites

1. Local development server running (`pnpm dev`) with ERPNext credentials configured in `.env`, or Vitest runner (`pnpm vitest`).
2. Authenticated staff session (`admin`, `dietitian`, or `receptionist`) to access `/admin/patients/[id]?section=documents`.

## Validation Scenarios

### Scenario 1: Targeted Unit & SSR Component Tests
Run all storage, helper, and patient profile tests:
```bash
pnpm vitest run src/modules/storage/application/__tests__/document-category.service.test.ts src/modules/storage/application/__tests__/document-status.service.test.ts src/modules/storage/application/__tests__/parse-upload-form.test.ts src/components/admin/patients/documents/__tests__/document-view-helpers.test.ts src/components/admin/patients/__tests__/PatientDocumentsGrid.test.tsx src/app/admin/patients/[id]/__tests__/patient-routes.test.ts
```
**Expected outcome**:
- `updateDocumentCategoryService` validates `DocumentCategorySchema`, sends ERPNext `PUT`, invalidates `patient-${patientId}` & `doctype-file`, logs `document.categorize`, and fails loud on 404/upstream errors.
- `updateDocumentStatusService` triggers `dispatchDietPlanNotification` **only** when `file_category === 'Diet Plan'`.
- `parseUploadFormData` applies optional `displayName` while preserving the original uploaded file extension.
- `filterAndSortPatientDocuments` accurately searches by filename, localized category, raw category, uploader, and `DD/MM/YYYY` date, filters by category/status, handles legacy/null categories under `'uncategorized'`, and sorts newest/oldest.
- `PatientDocumentsGrid` renders `"رفع مستند"`, search/category/status filters, preview/download actions, inline category selector, and omits `PatientInBodyCaptureModal`.

### Scenario 2: Browser End-to-End Verification (`/admin/patients/PAT-2026-000009?section=documents`)
1. Open `http://localhost:3001/admin/patients/PAT-2026-000009?section=documents`.
2. Confirm `"تسجيل قياس جديد / استيراد CSV"` is no longer shown in the Documents section and `"رفع مستند"` appears in the section header and empty state.
3. Click `"رفع مستند"`, drop two files (e.g. a PDF diet plan and a JPEG lab photo), rename the JPEG display title to `تحليل صورة دم`, assign categories (`Diet Plan`, `Lab Test / InBody`), and submit.
4. Confirm both files appear immediately in the grid and the `المستندات` tab count increments without reloading the page.
5. Type `تحليل صورة دم` or today's `DD/MM/YYYY` date in the search box, switch category filter pills (`الكل`, `تحاليل ومقاييس إنبودي`, `خطة غذائية`), and toggle sort order.
6. Change an existing file's category inline via the card dropdown, refresh the page, and confirm the new category persists.
7. Click the preview icon on a PDF or image to verify `DocumentPreviewDialog` opens cleanly with zoom/download controls.
8. Approve a `pending_review` non-Diet-Plan file and confirm its status updates to `معتمد ونشط` without dispatching a `diet_plan_ready` email.

### Scenario 3: Full Verification Gate
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
**Expected outcome**: Zero lint errors or warnings, zero TypeScript errors, all tests passing, and clean Next.js production build.
