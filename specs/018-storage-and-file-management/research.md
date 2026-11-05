# Phase 0 Research: Storage and File Management System

**Feature**: `018-storage-and-file-management`  
**Date**: 2026-11-04  
**Status**: Completed & Validated  

---

## 1. Technical Context & Gap Analysis of Current Implementation

### Current Implementation Assessment
In the current codebase:
1. `src/modules/admin/document-vault.ts` implements `listVaultDocuments` and `uploadVaultDocument`.
   - **Gap**: `uploadVaultDocument` takes a `fileUrl: string` (e.g. `https://external.com/file.pdf`). It does not accept binary files or multipart forms.
   - **Vulnerability**: Sets `is_private: 0` in ERPNext payload:
     ```ts
     const payload = {
       file_name: data.fileName,
       file_url: data.fileUrl,
       file_category: category,
       attached_to_doctype: 'Patient',
       attached_to_name: data.patientId,
       custom_document_status: initialStatus,
       is_private: 0, // CRITICAL SECURITY FLAW: Patient medical files are public!
     };
     ```
   - **Vulnerability**: Direct links in `UploadDocumentForm.tsx`, `PatientDetailsTabs.tsx`, and `admin/documents/page.tsx` render `<a href={doc.fileUrl} target="_blank">`. If the file were made private in ERPNext (`is_private: 1`), this link would immediately return 403 Forbidden to patients/doctors because their browsers do not have Frappe admin session cookies.
2. `src/lib/erpnext/client.ts` only provides `erpFetch` with `'Content-Type': 'application/json'` and `JSON.stringify(body)`. There is no `FormData` or binary stream helper.
3. In `mdiprove-local` (the legacy Laravel reference), documents are managed with a rich taxonomy (`DocumentTypeSlug`: `LABORATORY`, `RADIOLOGY`, `ENDOSCOPY_REPORTS`, `MEDICAL_REPORTS`, `OTHER_DOCUMENTS`), multi-file downloads via ZIP / PDF merge (`DocumentDownloadService`), and media disks.

---

## 2. Research Decisions & Architectural Choices

### Decision 1: Storage Provider Abstraction (`IStorageProvider`)
- **Decision**: Define a domain interface `IStorageProvider` in `src/modules/storage/domain/storage-provider.interface.ts`.
- **Implementation**:
  ```ts
  export interface StoredFileDescriptor {
    fileId: string;
    fileName: string;
    fileUrl: string;
    fileSize: number;
    mimeType: string;
    isPrivate: boolean;
    provider: 'erpnext' | 's3' | 'local';
    storageKey: string;
    createdAt: string;
  }

  export interface IStorageProvider {
    upload(input: {
      fileBuffer: Buffer;
      fileName: string;
      mimeType: string;
      isPrivate: boolean;
      folder?: string;
      attachedToDocType?: string;
      attachedToName?: string;
    }): Promise<StoredFileDescriptor>;

    getStream(storageKeyOrUrl: string): Promise<{
      stream: NodeJS.ReadableStream | ReadableStream;
      contentLength?: number;
      contentType: string;
    }>;

    delete(storageKeyOrUrl: string): Promise<boolean>;
  }
  ```
- **Rationale**: Decouples the portal from vendor storage mechanisms. Allows the system to use ERPNext private storage immediately with zero external infrastructure, while providing a drop-in adapter for AWS S3, Cloudflare R2, MinIO, or local disk without changing the business logic.
- **Alternatives Considered**: Direct S3 SDK integration. Rejected because ERPNext is already the source of truth for patient records, and Frappe provides native private file storage backed by MariaDB metadata and filesystem security.

### Decision 2: ERPNext Binary Multipart Upload Integration
- **Decision**: Implement `uploadFileToERPNext` using Frappe's standard REST endpoint `/api/method/upload_file`.
- **Technical Protocol**:
  Frappe expects a `multipart/form-data` request with:
  - `file`: binary stream/blob
  - `filename`: sanitized filename string
  - `is_private`: `1` (stores file in `/private/files/` of the Frappe site)
  - `doctype`: `'Patient'`
  - `docname`: patient ID (e.g. `'PAT-2026-00042'`)
  - `folder`: `'Home/Attachments'`
  - Authentication: `token <ERPNEXT_ADMIN_API_KEY>:<ERPNEXT_ADMIN_API_SECRET>`
- **Response Handling**: Frappe returns:
  ```json
  {
    "message": {
      "name": "a1b2c3d4e5",
      "file_name": "lab_report.pdf",
      "file_url": "/private/files/lab_report.pdf",
      "is_private": 1,
      "file_size": 1048576
    }
  }
  ```
  The returned record is then updated with custom clinical fields (`custom_document_status`, `file_category`).
- **Rationale**: Complies with Constitution Principle IV (Non-Destructive External Integration). Uses native Frappe extension points and standard File DocType.

### Decision 3: Authenticated Secure Streaming Proxy (`/api/storage/files/[fileId]`)
- **Decision**: All private file downloads and inline views must route through `/api/storage/files/[fileId]` (or `/api/storage/files/[fileId]?action=download`).
- **Authorization Flow**:
  1. Authenticate user via NextAuth session.
  2. Retrieve File metadata from ERPNext (`/api/resource/File/[fileId]`).
  3. Validate access:
     - If user is Staff (`admin`, `doctor`, `dietitian`, `receptionist`): Access GRANTED.
     - If user is Patient: check if `attached_to_doctype === 'Patient'` and `attached_to_name === session.user.patientId`. If match: Access GRANTED. Otherwise: HTTP 403 FORBIDDEN.
  4. Stream private bytes from ERPNext using internal service credentials.
  5. Log audit event: `document.view` or `document.download`.
  6. Response Headers:
     - `Content-Type`: file's validated MIME type.
     - `Content-Disposition`: `inline; filename="[fileName]"` (default) or `attachment; filename="[fileName]"` (when `action=download`).
     - `X-Content-Type-Options: nosniff`.
     - `Content-Security-Policy: default-src 'none'; sandbox`.
- **Rationale**: Eliminates the 403 session bug while plugging the HIPAA/GDPR data leakage vulnerability.

### Decision 4: Magic Byte Sniffing & File Validation
- **Decision**: Implement lightweight, zero-dependency binary signature verification on the server before dispatching to storage.
- **Allowed MIME Types & Signatures**:
  | Format | MIME Type | Magic Bytes (Hex) | Max Size |
  |---|---|---|---|
  | PDF | `application/pdf` | `25 50 44 46` (`%PDF`) | 25 MB |
  | JPEG | `image/jpeg` | `FF D8 FF` | 15 MB |
  | PNG | `image/png` | `89 50 4E 47 0D 0A 1A 0A` | 15 MB |
  | WebP | `image/webp` | `52 49 46 46 ... 57 45 42 50` (`RIFF...WEBP`) | 15 MB |
- **Security Rejection**: Reject any file with executable or script extensions (`.exe`, `.sh`, `.php`, `.js`, `.bat`, `.svg`, `.html`) or where the binary signature does not match the declared extension.
- **Rationale**: Guarantees defense-in-depth against malicious file uploads and MIME confusion attacks.

### Decision 5: Standardized Clinical Document Taxonomy
- **Decision**: Unify taxonomy across portal, clinic settings, and ERPNext:
  1. `Diet Plan` (خطة غذائية) — Dietary schedules, meal plans, macro targets.
  2. `Lab Test / InBody` (تحاليل ومقاييس إنبودي) — Blood work, bioimpedance scans, lipid panels.
  3. `Radiology & Scans` (أشعات وفحوصات تصويرية) — Ultrasounds, X-Rays, DEXA body composition.
  4. `Prescription` (روشتات وتقارير طبية) — Medical prescriptions, physician consultation notes.
  5. `General Document` (مستند عام) — ID copies, insurance cards, consent forms.

### Decision 6: Patient Self-Service Portal Upload
- **Decision**: Add a "رفع مستند أو تحليل" (Upload Document/Test) capability in the patient portal.
- **Workflow**:
  1. Patient selects file and chooses category (default: `Lab Test / InBody`).
  2. Uploaded with `status = 'pending_review'` and `is_private = 1`.
  3. Doctor / Dietitian Cockpit surfaces a badge: "مستندات جديدة بانتظار المراجعة" (New documents pending review).
  4. Staff can review and click "Approve" or "Reject".

---

## 3. Risk Assessment & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Large file uploads consuming memory on Next.js server | High | Stream multipart bodies directly to ERPNext using Node.js Streams; configure Next.js body parser limit to 30MB |
| Network latency fetching file through Next.js proxy | Medium | Pass through upstream HTTP chunked transfer encoding (`ReadableStream`); browser receives bytes as they arrive from ERPNext |
| Concurrent upload of duplicate files | Low | Generate deterministic or UUID-tagged filenames; verify idempotency key on webhooks |
| Patient accessing another patient's documents via manipulated ID | Critical | Strict authorization check comparing `session.user.patientId` to ERPNext File `attached_to_name` with immediate fail-loud 403 |
