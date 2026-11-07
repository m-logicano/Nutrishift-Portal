# Clinical Storage & Document Management Architecture

## Overview

Nutrishift Portal manages clinical documents (diet plans, lab tests, InBody body composition sheets, radiology scans, and medical prescriptions) with strict HIPAA/GDPR isolation and zero public exposure.

## Architecture & Ports/Adapters

```
+-------------------------------------------------------------+
|                     Next.js UI Layer                        |
|  - Staff Vault: UploadDocumentForm.tsx, DocumentsVaultTable  |
|  - Patient Portal: PatientUploadDocumentModal, PreviewModal  |
+------------------------------+------------------------------+
                               |
                               v
+-------------------------------------------------------------+
|                      Actions & Routes                       |
|  - Server Actions: src/actions/storage.ts                   |
|  - Multipart Upload: /api/storage/upload                    |
|  - Secure Streaming Proxy: /api/storage/files/[fileId]      |
+------------------------------+------------------------------+
                               |
                               v
+-------------------------------------------------------------+
|                     Application Layer                       |
|  - upload-document.service.ts                               |
|  - get-file-stream.service.ts (RBAC + Ownership Checks)     |
|  - document-status.service.ts (Approve / Reject)            |
+------------------------------+------------------------------+
                               |
                               v
+-------------------------------------------------------------+
|                 Domain Port (IStorageProvider)              |
|  - upload(input): StoredFileDescriptor                      |
|  - getStream(storageKey): StorageStreamResult               |
|  - delete(storageKey): boolean                              |
+------------------------------+------------------------------+
            |                                  |
            v                                  v
+---------------------------+      +--------------------------+
|  ERPNextStorageProvider   |      |   LocalStorageProvider   |
|  - /api/method/upload_file|      |   - In-memory / local    |
|  - is_private: 1          |      |   - Test isolation       |
|  - /private/files/...     |      +--------------------------+
+---------------------------+
```

## Security & Privacy Protections

1. **Zero Public Exposure (`is_private: 1`)**:
   All patient clinical files are stored strictly in private directories (`/private/files/`) on the Frappe/ERPNext backend.
2. **Authenticated Streaming Proxy**:
   Direct links to Frappe files are never exposed to clients. All file downloads and inline views route through `/api/storage/files/[fileId]` which enforces:
   - User authentication via NextAuth session.
   - Role-Based Access Control (RBAC): Staff (`admin`, `receptionist`, `doctor`, `dietitian`) can view all patient clinical files.
   - Strict Ownership: Patients can ONLY access files where `attached_to_name === session.user.patientId`. Attempts to view other patients' documents immediately fail loud with HTTP 403 Forbidden.
3. **Security Headers**:
   - `X-Content-Type-Options: nosniff` (prevents MIME type confusion attacks)
   - `Content-Security-Policy: default-src 'none'; sandbox allow-scripts` (isolates untrusted file rendering)
   - `Content-Disposition: inline` for preview modal vs `attachment; filename="..."` for download.
4. **Magic Byte Signature Validation**:
   Pure Node.js file header sniffer verifies that uploaded files genuinely match declared types (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`) before sending them to storage, rejecting disguised scripts or executables.
5. **Comprehensive Audit Ledger**:
   Every file operation produces an immutable audit record:
   - `document.upload`
   - `document.view`
   - `document.download`
   - `document.approve`
   - `document.reject`
