# Quickstart & Verification Guide: Clinical Storage & File Management

**Feature**: `018-storage-and-file-management`  
**Date**: 2026-11-04  
**Status**: Ready for Verification  

---

## 1. Prerequisites & Environment Setup

Ensure the following variables are present in `.env.local`:
```bash
# ERPNext Admin Credentials (used by server proxy)
ERPNEXT_URL=https://erpn.nutri-shift.com
ERPNEXT_ADMIN_API_KEY=your_admin_api_key
ERPNEXT_ADMIN_API_SECRET=your_admin_api_secret

# Portal base URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 2. Validation Scenarios

### Scenario 1: Staff Binary Upload via Drag-and-Drop (Happy Path)
1. Navigate to `/admin/documents` in browser.
2. Select an active test patient (e.g. `PAT-2026-00001`).
3. Select Category: **"Diet Plan"**.
4. Drop a valid test PDF file (e.g. `Diet_Plan_W1.pdf`, size < 25MB) into the dropzone.
5. Select Status: **"اعتماد فوري" (Approved Immediately)**.
6. Click **"إيداع المستند بالخزينة" (Upload & Deposit)**.
7. **Expected Outcome**:
   - Upload progress bar animates to 100%.
   - Success toast appears: `تم رفع وإرفاق المستند بنجاح للمريض كـ [Diet Plan]`.
   - File appears in the "المستندات المحفوظة بالخزينة" table with a private proxy link (`/api/storage/files/...`).
   - ERPNext records `is_private = 1` for the file.
   - Audit trail registers action `document.upload`.

### Scenario 2: File Hygiene & Malicious Extension Rejection
1. Attempt to upload a disallowed file type (e.g. `malicious.exe` or `test.svg`).
2. **Expected Outcome**:
   - Client-side validation immediately rejects the file with a clear warning: `نوع الملف غير مدعوم. الصيغ المسموحة هي: PDF, JPEG, PNG, WebP`.
   - If submitted directly via API, the server returns HTTP 400 with code `INVALID_MIME_TYPE`.

### Scenario 3: Secure Authenticated File Proxy & Authorization
1. Copy the generated file proxy link: `http://localhost:3000/api/storage/files/[fileId]?action=view`.
2. Open an Incognito / Private browser session (Unauthenticated) and paste the URL.
3. **Expected Outcome**:
   - HTTP 401 Unauthorized is returned; no file data is leaked.
4. Log in as a patient whose ID does *not* match the document's `patientId`.
5. **Expected Outcome**:
   - HTTP 403 Forbidden is returned with audit alert.
6. Log in as the matching patient or clinical staff member.
7. **Expected Outcome**:
   - HTTP 200 OK: the PDF or image streams cleanly with `Content-Type: application/pdf`, `X-Content-Type-Options: nosniff`, and sandbox headers.

### Scenario 4: In-Browser Document Preview Modal
1. On `/admin/documents` or in Patient Details (`/admin/patients/[id]`), click the eye / preview icon on a document row.
2. **Expected Outcome**:
   - A modal dialog opens displaying the document inline.
   - For PDFs, an embedded responsive viewer renders the pages with print/zoom controls.
   - For images, an optimized zoomable lightbox appears.
   - No raw external or unauthenticated tabs are opened.

---

## 3. Automated Test Execution

Run the co-located unit and integration test suite:

```bash
# Run storage module tests
pnpm test test/modules/storage/storage-provider.test.ts
pnpm test test/modules/storage/magic-bytes.test.ts
pnpm test test/modules/storage/file-proxy-auth.test.ts

# Full repository verification gate
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
