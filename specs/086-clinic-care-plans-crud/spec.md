# Feature Specification: Clinic Care Plans CRUD & Patient Assignment Workspace

**Feature Branch**: `086-clinic-care-plans-crud`  
**Created**: 2026-11-20  
**Status**: Ready for Planning  
**Input**: User description: "implement CRUD functionality on /admin/clinic-care/plans including plan upload and patient assignment"

---

## 1. Executive Summary

The view at `http://localhost:3001/admin/clinic-care/plans` currently acts solely as an operational taskboard placeholder for overdue meal plan deliveries (`mealPlansDue`), with a hardcoded empty backend query and a stubbed toast on the "Upload Plan" button. It lacks any document management or CRUD capabilities.

This feature transforms `/admin/clinic-care/plans` into a complete **Clinic Nutrition Plans Workspace** that integrates:
1. **Create (Upload & Assign)**: A dedicated "رفع وتعيين خطة غذائية" (Upload & Assign Plan) modal that allows clinicians to search for any clinic patient using `PatientSearchCombobox`, upload a PDF/document, add clinical notes, and assign it directly to the patient's record in ERPNext private vault storage.
2. **Read (Plans Ledger)**: A chronological, searchable, and filterable ledger of all uploaded diet plans for clinic patients, with direct PDF previewing, secure token-proxied downloads, patient metadata, and uploader attribution.
3. **Update (Status & Replacement)**: Capability to mark plans as delivered, update clinical notes, replace an existing plan file with an updated version, and complete due delivery tasks upon upload.
4. **Delete (Archive/Remove)**: Secure deletion/archival of obsolete or mistakenly uploaded plans with role-based authorization (`admin`, `dietitian`) and immutable audit logging.
5. **Seamless Task Linkage**: When clicking "Upload Plan" on a due delivery card in the taskboard, the upload modal automatically pre-fills the patient identity and completes the task upon successful upload.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Upload New Diet Plan & Assign to Patient (Create) (Priority: P1)

As a clinic dietitian or nutritionist,  
I want an intuitive "رفع خطة غذائية" (Upload Plan) action on `/admin/clinic-care/plans`,  
So that I can search and select a clinic patient, upload a customized PDF diet plan, add notes, and securely attach it to their patient profile in ERPNext.

**Why this priority**: Core requirement. Clinicians must be able to deliver nutritional therapy files to clinic patients without navigating away to the general administrative document vault.

**Independent Test**:  
1. Navigate to `http://localhost:3001/admin/clinic-care/plans`.
2. Click the primary "رفع خطة جديدة" (Upload New Plan) button in the header.
3. Search and select a patient in the modal, attach a PDF (`Diet_Plan_V1.pdf`), add notes ("Low carb 1500 kcal"), and submit.
4. Verify the plan immediately appears at the top of the Clinic Plans Ledger with patient name, file link, and timestamp.
5. Verify the file is attached to the patient in ERPNext (`File` doc attached to `Patient`, category `Diet Plan`).

**Acceptance Scenarios**:
1. **Given** a clinician on `/admin/clinic-care/plans`, **When** clicking "رفع خطة جديدة", **Then** the `UploadPlanDialog` opens with autofocus on the patient search input.
2. **Given** no patient is selected or no file is dropped, **When** submitting the form, **Then** client validation flags the missing fields and prevents dispatch.
3. **Given** a valid PDF and selected patient, **When** submitting, **Then** `uploadClinicPlanAction` uploads the binary to ERPNext private vault, logs the audit entry, and updates the UI without page reload.
4. **Given** an overdue meal plan task card on the "الخطط المستحقة" tab, **When** clicking "رفع الخطة (PDF)", **Then** the upload dialog opens with the patient pre-selected and `taskId` bound. Upon upload completion, the task is marked completed and removed from the due list.

---

### User Story 2 - Comprehensive Clinic Plans Ledger & Preview (Read) (Priority: P1)

As a clinical team member,  
I want a consolidated ledger of all uploaded clinic nutrition plans on `/admin/clinic-care/plans`,  
So that I can quickly review historical plans, search by patient name or phone, filter by branch/date, and preview or download the PDF file directly.

**Why this priority**: Essential clinical transparency. Clinicians need immediate access to previously assigned diet plans to verify patient progress during consultations.

**Independent Test**:  
1. Navigate to `/admin/clinic-care/plans`.
2. Verify the "سجل الخطط الغذائية" (Plans Ledger) displays uploaded diet plans with: Patient Name, File Name, Assigned Date, Uploader Staff, and Action buttons.
3. Click "معاينة" (Preview) to open the PDF in the secure preview dialog.
4. Click "تحميل" (Download) to open the file in a new tab via the authenticated secure proxy stream.
5. Filter by patient name or phone in the search bar and verify matching records update in real time.

**Acceptance Scenarios**:
1. **Given** existing diet plans in the system, **When** loading the page, **Then** the plans ledger renders with correct patient badges, creation timestamps, and file metadata.
2. **Given** a clinician clicking the preview eye icon, **When** the dialog renders, **Then** the PDF is viewable in-modal without triggering an unauthenticated download.
3. **Given** search input `0100...` or `أحمد`, **When** typing in the search bar, **Then** the list filters client-side or server-queries matching patient records.

---

### User Story 3 - Plan Lifecycle Update & Task Resolution (Update) (Priority: P2)

As a dietitian managing patient compliance,  
I want to update plan notes, confirm patient delivery (via WhatsApp or in-clinic), and supersede old plans with newer revisions,  
So that the care team maintains an accurate audit trail of what nutritional regimen the patient is currently following.

**Why this priority**: Prevents clinical confusion when patients are transitioned to phase 2 or maintenance plans.

**Independent Test**:  
1. On an existing plan row, click the action menu $\rightarrow$ "تحديث الملاحظات" (Edit Notes) or "تأكيد التسليم" (Mark Delivered).
2. Update notes to "تم تسليم الخطة بالعيادة ومراجعة بدائل النشويات".
3. Verify the updated status and notes persist and reflect immediately in the UI.

**Acceptance Scenarios**:
1. **Given** a plan row, **When** clicking "تأكيد التسليم", **Then** the delivery status updates to `Delivered` and records the clinician's timestamp.
2. **Given** a patient requiring an updated plan, **When** uploading a new plan for the same patient, **Then** the system tags the new plan as active while retaining historical plans in the patient's chronology.

---

### User Story 4 - Archive & Delete Obsolete Plans (Delete) (Priority: P2)

As an authorized clinic administrator or lead dietitian,  
I want to archive or safely delete mistakenly uploaded or obsolete diet plan files,  
So that patient records remain clean and free from duplicate or erroneous files.

**Why this priority**: Operational hygiene and clinical safety. Ensures outdated or erroneous plans uploaded by mistake are not shared with patients.

**Independent Test**:  
1. Click the trash/archive icon on an erroneous plan row.
2. Verify an explicit confirmation modal appears ("هل أنت متأكد من حذف هذه الخطة؟").
3. Confirm deletion. Verify the file is marked deleted/detached in ERPNext, the audit logger logs the action with staff email, and the row disappears from the active ledger.

**Acceptance Scenarios**:
1. **Given** a non-admin/non-dietitian user, **When** viewing the plans ledger, **Then** delete actions are disabled or hidden.
2. **Given** confirmation of deletion, **When** `deleteClinicPlanAction` succeeds, **Then** the item is removed from the view and a success notification surfaces.
3. **Given** an error during deletion, **When** ERPNext rejects the mutation, **Then** an explicit error alert displays (Fail Loud) without silent dismissal.

---

## 3. Edge Cases & Constraints

1. **Large or Invalid Files**:
   - Only PDF and common image formats (`application/pdf`, `image/png`, `image/jpeg`, `image/webp`) are permitted.
   - Max file size strictly enforced at 10 MB via magic bytes detection (Constitution Principle VI).
2. **Concurrent Deletion or Upload**:
   - Double submission during upload is guarded by UI loading transitions (`isPending`) and distributed lock where applicable.
3. **Empty States**:
   - If no plans are uploaded, display a clean clinical empty state with an invitation to upload the first clinic plan.
4. **Patient Linking Integrity**:
   - `patientId` must be verified against ERPNext `Patient` doctype. Free-text names without an associated `patientId` are rejected.
5. **Fail Loud Invariant (Constitution Principle I)**:
   - Network errors, ERPNext storage failures, or authorization errors must display explicit error banners; silent catch or fallback to mock data is strictly forbidden.
6. **No Hardcoded Values (Constitution Principle II)**:
   - All labels, table columns, button texts, empty state descriptions, and toast messages must be centralized in `src/copy/care.ts`.

---

## 4. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a primary "رفع خطة جديدة" (Upload New Plan) button on `/admin/clinic-care/plans`.
- **FR-002**: System MUST render an `UploadPlanDialog` modal containing `PatientSearchCombobox`, a file dropzone with drag-and-drop support, clinical notes textarea, pre-filled patient mode, and instant upload confirmation.
- **FR-003**: System MUST execute `uploadClinicPlanAction` server action to store the uploaded binary into ERPNext private file storage (`File` doctype attached to `Patient` with `file_category = 'Diet Plan'`).
- **FR-004**: System MUST render a responsive, tabbed or segmented workspace on `/admin/clinic-care/plans` containing:
  - Tab 1: **"سجل الخطط الغذائية" (Plans Ledger)** — chronological list/table of uploaded plans.
  - Tab 2: **"الخطط المستحقة" (Due Delivery Tasks)** — operational taskboard of pending meal plan delivery obligations.
- **FR-005**: System MUST provide secure PDF viewing via `DocumentPreviewDialog` and secure download links proxied through the portal's authenticated storage proxy (`/api/storage/files/[id]`).
- **FR-006**: System MUST link due tasks to the upload flow: clicking "رفع الخطة" on a task pre-fills the patient in `UploadPlanDialog` and resolves the task upon successful upload.
- **FR-007**: System MUST provide a `deleteClinicPlanAction` server action with confirmation dialog, restricted to `admin` and `dietitian` roles, with comprehensive audit logging.
- **FR-008**: System MUST extract 100% of copy strings to `src/copy/care.ts` in Arabic and English dictionaries.

---

## 5. Success Criteria *(mandatory)*

- **SC-001**: Clinicians can upload a diet plan PDF, assign it to any patient, and see it reflected in the ledger in < 3 seconds.
- **SC-002**: 100% of uploaded plans are privately stored and attached to the patient in ERPNext without leaking public URLs.
- **SC-003**: Clicking "Upload Plan" on an overdue delivery card automatically fulfills the task upon upload completion.
- **SC-004**: Zero hardcoded strings; full parity between Arabic RTL and English LTR layouts.
- **SC-005**: Complete test suite pass: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
