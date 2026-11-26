# Phase 0 Research: Clinic Care Plans CRUD & Patient Assignment

**Feature**: `086-clinic-care-plans-crud`  
**Date**: 2026-11-20

---

## 1. Technical Context & Current State Analysis

### Current Routing & Presentation
- **Route**: `src/app/admin/clinic-care/plans/page.tsx`
  - Currently invokes `getCareTaskboardAction(CARE_CONFIG.modalities.clinic)`.
  - Passes `res.data.mealPlansDue` to `ClinicPlansView`.
- **Component**: `src/components/admin/care/ClinicPlansView.tsx`
  - Only renders a grid of `CareTaskCard` components with an operational priority filter (`all`, `urgent`, `high`, `medium`, `low`).
  - Has a dummy `handleUploadPlan`:
    ```typescript
    const handleUploadPlan = (taskId: string) => {
      setUploadNotice(`${copy.uploadNoticePrefix} ${taskId}`);
    };
    ```
  - Displays a blue banner when clicked, but does not open any dialog, form, or file selector.
- **Backend**: `src/modules/care/infrastructure/erpnext-care.gateway.ts`
  - Hardcodes `mealPlansDue: []` for `modality === CARE_CONFIG.modalities.clinic`.
- **Storage Subsystem**:
  - `src/modules/storage/application/upload-document.service.ts`: Already handles binary streaming, magic byte detection, ERPNext private vault storage (`is_private: true`), attachment to `Patient`, metadata assignment (`file_category: 'Diet Plan'`), audit logging, and cache revalidation.
  - `src/actions/storage.ts`: Exposes `uploadDocumentAction(formData: FormData)`.
  - `src/modules/admin/document-vault.ts`: Exposes `listVaultDocuments(filters)` which lists files attached to `Patient` with `file_category = 'Diet Plan'`.

---

## 2. Research Decisions & Architectural Trade-offs

### Decision 1: Reuse `uploadDocumentService` vs. Create New Storage Service
- **Option A**: Build a redundant file upload handler specifically for clinic plans.
- **Option B (Recommended)**: Create a domain-focused `uploadClinicPlanAction` server action that validates clinic permissions (`requireStaff('admin', 'dietitian')`), accepts FormData (`file`, `patientId`, `notes`, `taskId`), invokes the battle-tested `uploadDocumentService`, and automatically triggers delivery task completion if a `taskId` is supplied.
- **Rationale**: Follows DRY and Open/Closed principles (Constitution Principle IV & V). Guarantees that private storage, magic-byte MIME detection, 10MB size limits, and audit logs are consistently enforced.

### Decision 2: Workspace Layout (Ledger + Due Deliveries)
- **Option A**: Replace the due taskboard completely with a simple files table.
  - *Drawback*: Destroys the clinical operational queue where clinicians see which patients are due for periodic diet plan reviews.
- **Option B (Recommended)**: Provide a cohesive **Clinic Plans Workspace** featuring:
  - Header with metrics strip and primary `رفع خطة جديدة` (Upload New Plan) button.
  - View switcher / segmented tabs:
    - **سجل الخطط الغذائية (Plans Ledger)**: Full table/cards of uploaded diet plans, with patient identification, uploader staff, file size, upload date, in-dialog preview, download link, and delete/archive actions.
    - **الخطط المستحقة للتسليم (Due Deliveries)**: The operational cards for patients due for a plan adjustment.
- **Rationale**: Provides both entity CRUD (document management) and workflow management (actionable task queue) in one unified station without context switching.

### Decision 3: Patient Selection & Pre-fill UX
- **General Flow**: Clinician clicks "رفع خطة جديدة" in the header $\rightarrow$ `UploadPlanDialog` opens $\rightarrow$ Clinician types patient name or phone in `PatientSearchCombobox` $\rightarrow$ selects patient $\rightarrow$ drops PDF $\rightarrow$ adds optional notes $\rightarrow$ clicks Submit.
- **Taskboard-Driven Flow**: Clinician sees a card in "الخطط المستحقة" $\rightarrow$ clicks "رفع الخطة (PDF)" $\rightarrow$ `UploadPlanDialog` opens with the patient **pre-selected and locked** $\rightarrow$ clinician drops PDF $\rightarrow$ clicks Submit $\rightarrow$ the plan is uploaded, the task is marked completed, and the card disappears from the due queue.

### Decision 4: Deletion & Archival Safety
- Soft delete vs. detachment:
  - Deleting a plan deletes the `File` document in ERPNext or clears the attachment link.
  - Restricted to `admin` and `dietitian` staff.
  - Requires explicit confirmation via a confirmation dialog (`AlertDialog`).
  - Logs audit entry to ensure complete clinical governance.

---

## 3. Localization & Copy Governance (Constitution Principle II)

All new strings must be added to `src/copy/care.ts` under both `ar` and `en` branches:
- Upload dialog titles, labels, file dropzone messages, validation errors, success toasts.
- Ledger column headers (Patient, File, Date, Notes, Actions).
- Filter labels (Search by patient, filter by delivery status).
- Confirmation dialog copy for plan deletion.

---

## 4. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Large file uploads blocking server actions | Request timeout | Client validates 10MB limit; `detectMimeTypeFromBuffer` enforces streaming validation. |
| Incomplete patient selection | Orphan files in ERPNext | Schema validates `patientId` is a non-empty string referencing an existing patient. |
| Multiple clicks on submit | Duplicate file creation | Modal submit button disables and displays loader during transition (`useTransition` / `isPending`). |
| Accidental plan deletion | Loss of clinical history | Explicit confirmation dialog with irreversible action warning; restricted to authorized roles. |
