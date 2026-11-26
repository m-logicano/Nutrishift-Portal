# Implementation Plan: Clinic Care Plans CRUD & Patient Assignment Workspace

**Branch**: `086-clinic-care-plans-crud` | **Date**: 2026-11-20 | **Spec**: [specs/086-clinic-care-plans-crud/spec.md](spec.md)

---

## Summary

Transform the existing `/admin/clinic-care/plans` route from a placeholder operational taskboard with stubbed toast notices into a complete, production-grade **Clinic Nutrition Plans Workspace**. The workspace provides full CRUD capabilities:
1. **Create (Upload & Assign)**: Upload a plan PDF and assign it to any patient via `PatientSearchCombobox` using ERPNext private vault storage.
2. **Read (Plans Ledger)**: Consolidated, searchable table of all active clinic diet plans with in-modal PDF preview and secure download.
3. **Update (Fulfill & Revisions)**: Complete overdue delivery tasks upon plan upload, track delivery status, and attach clinical instructions.
4. **Delete (Archive/Remove)**: Secure deletion/archival with role authorization (`admin`, `dietitian`) and immutable audit logging.
5. **Due Queue Parity**: Seamless integration with the operational "الخطط المستحقة" (Due Deliveries) taskboard so clinicians can resolve due tasks directly from task cards.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Lucide React, Tailwind CSS 4, Zod 3.x  
**Storage**: ERPNext Healthcare v15 (MariaDB `tabFile` DocType attached to `Patient`, `is_private = 1`), Redis 6379  
**Testing**: Vitest (`pnpm test`), `@testing-library/react`  
**Target Platform**: Web (Desktop, Tablet, Mobile)  
**Project Type**: Healthcare Clinical EHR / Clinic Care Operations  
**Performance Goals**: < 200ms ledger rendering, < 2s PDF upload & assignment roundtrip  
**Constraints**: Zero hardcoded strings (Constitution Principle II); strict private vault file security (Constitution Principle IV); RTL Arabic default with complete LTR English parity  
**Scale/Scope**: Clinic care plans route (`/admin/clinic-care/plans`), 1 page, 3 components, 1 action module  

---

## Constitution Check

*GATE: All core principles from `.specify/memory/constitution.md` evaluated.*

| Principle | Status | Analysis & Compliance Plan |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | File validation errors (MIME type, size limit >10MB, unselected patient) and ERPNext API failures reject immediately with explicit UI alerts or toasts. No empty fallbacks. |
| **II. No Hardcoded Values** | ✅ PASS | 100% of labels, table headers, button copy, modal texts, validation errors, and success messages are defined in `src/copy/care.ts` in both Arabic and English. |
| **III. Plan Before Act** | ✅ PASS | Complete specification (`spec.md`), research (`research.md`), data model (`data-model.md`), contracts (`contracts/`), and quickstart (`quickstart.md`) prepared and confirmed before coding. |
| **IV. Non-Destructive External Integration** | ✅ PASS | Attaches to standard ERPNext `File` DocType (`attached_to_doctype = 'Patient'`, `attached_to_name = patientId`, `file_category = 'Diet Plan'`, `is_private = 1`). Preserves ERPNext core invariants. |
| **V. SOLID & View-Component Separation** | ✅ PASS | Presentation components (`UploadPlanDialog.tsx`, `ClinicPlansTable.tsx`) decoupled from route fetching in `page.tsx`. Reusable widgets remain in `src/components/`. |
| **VI. Strict Type Safety** | ✅ PASS | TypeScript `strict: true`, zero `any`, runtime Zod validation for all FormData and action inputs (`UploadClinicPlanSchema`, `DeleteClinicPlanSchema`). |
| **VII. Test-Driven Verification** | ✅ PASS | Co-located unit and integration tests verifying upload, validation, deletion, and task completion. Verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/086-clinic-care-plans-crud/
├── spec.md              # Feature specification & acceptance criteria
├── plan.md              # This file (Architectural implementation plan)
├── research.md          # Technical research, current state, and trade-offs
├── data-model.md        # Schemas, interfaces, and ERPNext DocType mapping
├── quickstart.md        # Manual & automated verification guide
└── contracts/
    └── clinic-plans-crud.contract.ts # Domain contracts and Zod schemas
```

### Source Code Changes

```text
src/
├── copy/
│   └── care.ts                             # Add Arabic & English copy for plans ledger, upload dialog, and deletion
├── actions/
│   ├── care.ts                             # Add uploadClinicPlanAction & deleteClinicPlanAction (or clinic-plans.ts)
│   └── __tests__/
│       └── clinic-plans.test.ts            # Unit tests for clinic plans server actions
├── components/admin/care/
│   ├── ClinicPlansView.tsx                 # Refactor into unified workspace with Ledger & Due tabs, and Upload button
│   ├── UploadPlanDialog.tsx                # [NEW] Modal for uploading PDF, selecting patient, adding notes
│   ├── ClinicPlansTable.tsx                # [NEW] Table/Cards listing uploaded plans with preview, download, and delete
│   └── __tests__/
│       ├── ClinicPlansView.test.tsx        # Integration tests for workspace tab switching & upload trigger
│       └── UploadPlanDialog.test.tsx       # Unit tests for upload validation & patient selection
└── app/admin/clinic-care/plans/
    └── page.tsx                            # Server Component: Fetch both uploaded plans and due tasks
```

---

## Implementation Phases & Detailed Tasks

### Phase 1: Copy & Configuration
1. Extend `src/copy/care.ts` with centralized bilingual copy (`ar` and `en`):
   - `clinic.plans.uploadModal`: Title, description, patient label, patient placeholder, file dropzone prompt, notes label, notes placeholder, submit button, uploading state, cancel button.
   - `clinic.plans.ledger`: Title, subtitle, empty state, search placeholder, columns (Patient, File, Date, Notes, Actions), preview action, download action, delete action.
   - `clinic.plans.tabs`: `ledger` ("سجل الخطط الغذائية"), `due` ("الخطط المستحقة للتسليم").
   - `clinic.plans.dialogs.delete`: Title, confirmation message, confirm button, cancel button.
   - `clinic.plans.notifications`: Upload success, delete success, validation errors.

### Phase 2: Server Actions & Backend Services
1. In `src/actions/care.ts` (or dedicated `src/actions/clinic-plans.ts`):
   - Implement `uploadClinicPlanAction(formData: FormData)`:
     - Enforce `requireStaff('admin', 'dietitian')`.
     - Parse and validate `file`, `patientId`, `notes`, `taskId` via Zod.
     - Invoke `uploadDocumentService` with category `'Diet Plan'` and `status: 'approved'`.
     - If `taskId` is provided, invoke care task resolution service or mark delivered.
     - Return typed `ActionResponse<ClinicNutritionPlan>`.
   - Implement `listClinicPlansAction()`:
     - Enforce `requireStaff('admin', 'dietitian')`.
     - Query ERPNext `File` records attached to `Patient` where `file_category = 'Diet Plan'`.
     - Join with patient names or format into `ClinicNutritionPlan[]`.
   - Implement `deleteClinicPlanAction(planId: string, patientId: string)`:
     - Enforce `requireStaff('admin', 'dietitian')`.
     - Delete or archive file record in ERPNext.
     - Log audit entry via `logAudit`.

### Phase 3: Presentation Components
1. Create `src/components/admin/care/UploadPlanDialog.tsx`:
   - Interactive modal with `PatientSearchCombobox`, `FileDropzone`, notes textarea.
   - Pre-fills patient and locks selection when opened from a specific task card.
   - Disables submit during pending transition.
2. Create `src/components/admin/care/ClinicPlansTable.tsx`:
   - Responsive table rendering uploaded plans with patient details, creation date, notes badge, and actions.
   - Integrated `DocumentPreviewDialog` trigger for instant PDF viewing.
   - Secure download link via `/api/storage/files/[id]`.
   - Delete confirmation dialog.
3. Refactor `src/components/admin/care/ClinicPlansView.tsx`:
   - Header with metric pills ("إجمالي الخطط", "خطط مستحقة") and primary `رفع خطة جديدة` button.
   - Segmented tab switch:
     - Tab 1: **سجل الخطط الغذائية** (`ClinicPlansTable`)
     - Tab 2: **الخطط المستحقة** (Existing `CareTaskCard` grid with priority filter)
   - Wires `onUploadPlan(taskId)` on `CareTaskCard` to open `UploadPlanDialog` with pre-filled patient info.
4. Update `src/app/admin/clinic-care/plans/page.tsx`:
   - Fetches both `listClinicPlansAction()` and `getCareTaskboardAction(CARE_CONFIG.modalities.clinic)`.
   - Passes data to the unified `ClinicPlansView`.

### Phase 4: Automated Testing & Verification Gate
1. Write unit tests for `UploadPlanDialog` (validation, patient search, file dropping).
2. Write integration tests for `ClinicPlansView` (tab switching, upload triggering, task resolution).
3. Run verification suite: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
