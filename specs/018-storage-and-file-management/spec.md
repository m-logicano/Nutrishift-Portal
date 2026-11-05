# Feature Specification: Comprehensive Clinical Storage and File Management System

**Feature Branch**: `018-storage-and-file-management`  
**Created**: 2026-11-04  
**Status**: Draft  
**Input**: Review implemented storage and file management, identify gaps, security vulnerabilities, and propose complete enterprise architecture.

---

## 1. Executive Summary & Problem Statement

Nutrishift Portal currently features an embryonic "Document Vault" (`src/modules/admin/document-vault.ts`, `UploadDocumentForm.tsx`) that suffers from critical architectural and security deficiencies:
1. **No Binary Upload Pipeline**: The upload form requires administrative staff to paste external URLs (`fileUrl`) rather than uploading actual files from their device.
2. **Critical Security Vulnerability (HIPAA/GDPR Breach Risk)**: Files are stored with `is_private: 0` in ERPNext, exposing confidential clinical documents (diet plans, lab results, medical reports) as public unauthenticated URLs on the web.
3. **No Authenticated Access Proxy**: Direct links (`<a href={doc.fileUrl}>`) break when pointing to private ERPNext files because the patient or staff browser lacks an ERPNext session cookie.
4. **No Patient Self-Service Upload**: Patients cannot upload their lab tests, InBody scans, or medical histories from their portal.
5. **No File Hygiene or Validation**: No binary magic-number validation, no size bounds enforcement, and no sanitization of file names.
6. **No Storage Provider Abstraction**: Tightly coupled to ERPNext REST API without an `IStorageProvider` interface capable of supporting S3/MinIO/Cloudflare R2 or local testing.

This specification details a complete, production-ready, secure Storage and File Management architecture for both Clinical Staff and Patients.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Secure Staff Binary Upload with Category & Instant Notification (Priority: P1)

As a clinical administrator or dietitian,  
I want to drag and drop or select actual document files (PDF, JPG, PNG) from my computer, select a patient and clinical category, choose approval status, and have the system securely store the file in ERPNext's private vault and notify the patient,  
So that patient records are kept safe, organized, and accessible without relying on external file hosting.

**Why this priority**: Core operational requirement. The clinic cannot function efficiently if staff must find third-party hosting for every diet plan or lab report.

**Independent Test**:
Upload a PDF (e.g., `Diet_Plan_Week1.pdf`) via `/admin/documents`, verify it is stored privately in ERPNext via `/api/method/upload_file`, verify the `File` document has `is_private: 1`, verify an audit log is written, and verify the patient receives a notification if approved.

**Acceptance Scenarios**:
1. **Given** an authenticated staff member on `/admin/documents`,  
   **When** they select a patient, pick "Diet Plan", select a 3MB PDF file via file dropzone, and click "Upload & Secure",  
   **Then** the file is securely streamed to ERPNext private storage, associated with the Patient DocType, marked with the chosen status, and an audit entry `document.upload` is generated.
2. **Given** a file upload with `status: 'approved'` and category `'Diet Plan'`,  
   **When** the upload completes successfully,  
   **Then** a notification is dispatched to the patient (WhatsApp / Email) containing a secure portal link to view the plan.
3. **Given** a user attempts to upload an unsupported format (e.g. `.exe`, `.sh`, `.html`) or a file exceeding 25MB,  
   **When** the file is chosen,  
   **Then** the UI immediately rejects the file with a clear Arabic error message and fails loud at the API boundary.

---

### User Story 2 - Authenticated Streaming & Secure File Access (Priority: P1)

As a patient or authorized doctor,  
I want to view or download private clinical files through an authenticated Next.js proxy route,  
So that my medical data is never exposed publicly and unauthorized third parties cannot access clinical documents.

**Why this priority**: Non-negotiable security and compliance requirement. All clinical files must be strictly protected by authorization checks.

**Independent Test**:
Attempt to access `/api/storage/files/[fileId]` without a session (expect 401). Access with another patient's session (expect 403). Access with the owning patient's session or an authorized staff session (expect 200 with streamed binary content, correct `Content-Type`, and security headers).

**Acceptance Scenarios**:
1. **Given** an unauthenticated request to `/api/storage/files/[fileId]`,  
   **When** the endpoint is queried,  
   **Then** it responds with HTTP 401 Unauthorized.
2. **Given** a logged-in patient accessing `/api/storage/files/[fileId]`,  
   **When** the file is attached to that patient's record,  
   **Then** the proxy verifies ownership, streams the file from ERPNext private storage using administrative service tokens, logs `document.view` in the audit trail, and serves it with `Content-Security-Policy: sandbox` to prevent XSS.
3. **Given** a logged-in patient accessing a file attached to a *different* patient,  
   **When** the ownership check fails,  
   **Then** it fails loud with HTTP 403 Forbidden and logs an authorization violation.

---

### User Story 3 - Patient Portal Self-Service Upload (Priority: P2)

As an active patient,  
I want to upload my external lab test results, InBody reports, and previous medical prescriptions from my portal,  
So that my assigned doctor and dietitian can review them prior to my consultation.

**Why this priority**: Enhances consultation preparation and patient engagement.

**Independent Test**:
Log in as a patient on the portal dashboard, navigate to the Medical Files tab, drag and drop an InBody report scan (PNG/PDF), submit, and verify it appears with status `pending_review` in both the patient's view and the doctor's cockpit.

**Acceptance Scenarios**:
1. **Given** an authenticated patient on the portal,  
   **When** they upload a 4MB PDF lab test under category `Lab Test / InBody`,  
   **Then** the file is uploaded to the private vault with status `pending_review` and attached to their Patient ID.
2. **Given** the doctor reviews the uploaded lab test in the Cockpit or Patient Card,  
   **When** the doctor clicks "Approve / Acknowledge",  
   **Then** the document status updates to `approved` and is logged in the clinical audit history.

---

### User Story 4 - Multi-Format Download & In-Browser Preview Modal (Priority: P2)

As a doctor or patient,  
I want to preview PDF and image documents directly inside the portal without opening new unauthenticated tabs,  
So that I have a fast, seamless clinical workflow.

**Why this priority**: Usability and clinical speed. Opening new raw tabs exposes raw URLs and often triggers download dialogs instead of previewing.

**Independent Test**:
Click "معاينة" (Preview) on a document row; verify a modal dialog opens rendering the PDF via an embedded viewer or rendering the image, with zoom and print controls.

---

## 3. Edge Cases & Failure Modes

1. **ERPNext Storage API Downtime**: When ERPNext is unreachable during upload, the system must not create dangling records or report false success; it must return a structured 502/503 error and notify the operator.
2. **Corrupted or Masqueraded Files**: A file named `report.pdf` that is actually an executable shell script or HTML file must be rejected via magic byte inspection before streaming to storage.
3. **Large File Upload Timeout**: Large files (up to 25MB) must stream efficiently with progress tracking; timeouts must be clearly surfaced with a retry option.
4. **Concurrent Deletions / Access**: If a file is deleted in ERPNext while a download is requested, return HTTP 404 with friendly localization.
5. **Special Characters in Filenames**: Arabic filenames (e.g. `خطة_غذائية_عمر.pdf`) and spaces must be properly sanitized, preserving UTF-8 encoded Arabic names in `file_name` while generating safe ASCII storage identifiers.

---

## 4. Functional Requirements

### Upload & Ingestion
- **FR-001**: System MUST accept binary file uploads via standard HTML5 `multipart/form-data` and Server Actions.
- **FR-002**: System MUST validate file MIME types using both extension allowlisting AND magic bytes (file signature sniffing). Allowed: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`.
- **FR-003**: System MUST enforce a maximum upload file size of 25MB for clinical documents and 10MB for general avatars/receipts.
- **FR-004**: System MUST store all patient files with `is_private = 1` in ERPNext private storage (`/private/files/`).

### Access & Security
- **FR-005**: System MUST serve private files exclusively through an authenticated Next.js proxy route (`/api/storage/files/[fileId]`).
- **FR-006**: System MUST verify that the requesting user is either:
  1. An administrator, receptionist, doctor, or dietitian (`staff` role), OR
  2. The authenticated patient to whom the document is attached (`attached_to_name === session.user.patientId`).
- **FR-007**: System MUST emit `document.view` and `document.download` audit log entries for every accessed document.
- **FR-008**: System MUST serve downloads with security headers: `X-Content-Type-Options: nosniff` and appropriate `Content-Disposition` (`inline` for preview, `attachment` for download).

### Document Taxonomy & State
- **FR-009**: System MUST support canonical document categories:
  - `Diet Plan` (خطة غذائية)
  - `Lab Test / InBody` (تحاليل ومقاييس إنبودي)
  - `Radiology & Scans` (أشعات وفحوصات)
  - `Prescription` (روشتة / تقرير طبي)
  - `General Document` (مستند عام)
- **FR-010**: System MUST track document lifecycle states: `pending_review` (قيد التدقيق), `approved` (معتمد), `rejected` (مرفوض), `archived` (مؤرشف).

### Storage Architecture
- **FR-011**: System MUST define an `IStorageService` interface abstracting storage operations (`uploadFile`, `getFileStream`, `deleteFile`, `getFileMetadata`).
- **FR-012**: System MUST provide an `ERPNextPrivateStorageProvider` implementing `IStorageService` via Frappe's `/api/method/upload_file` and private file streaming.
- **FR-013**: System MUST provide an extension hook for S3/MinIO/Cloudflare R2 providers for future cloud offloading without changing the domain layer.

---

## 5. Non-Functional Requirements

- **NFR-001 (Performance)**: File download proxy must stream chunks directly from upstream without buffering the entire multi-megabyte file in Next.js server memory.
- **NFR-002 (Compliance)**: Zero unauthenticated or public file exposure for patient clinical records (Strict HIPAA/GDPR alignment).
- **NFR-003 (Reliability)**: Idempotent file upload handling to prevent orphan records upon network interruption.
- **NFR-004 (Accessibility & UX)**: Accessible drag-and-drop zone with keyboard focus, clear Arabic labels, and upload progress bar.
