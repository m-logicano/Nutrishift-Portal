# Phase 1 Data Model: Clinical Storage & Document Vault

**Feature**: `018-storage-and-file-management`  
**Date**: 2026-11-04  
**Status**: Complete  

---

## 1. Domain Entities & Interfaces

### 1.1 Clinical Document Entity (`ClinicalDocument`)

Represents a managed clinical or administrative file attached to a patient in Nutrishift Portal and synchronized with ERPNext.

```typescript
export type DocumentCategory =
  | 'Diet Plan'
  | 'Lab Test / InBody'
  | 'Radiology & Scans'
  | 'Prescription'
  | 'General Document';

export type DocumentLifecycleStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type StorageProviderType = 'erpnext' | 's3' | 'local';

export interface ClinicalDocument {
  id: string; // ERPNext File name (hash ID, e.g. "a9f82d1b0c")
  fileName: string; // Sanitized display name (e.g. "InBody_Report_2026_11.pdf")
  fileUrl: string; // Internal storage URL (e.g. "/private/files/InBody_Report_2026_11.pdf")
  downloadProxyUrl: string; // Authenticated proxy URL (e.g. "/api/storage/files/a9f82d1b0c?action=download")
  viewProxyUrl: string; // Inline view proxy URL (e.g. "/api/storage/files/a9f82d1b0c?action=view")
  fileCategory: DocumentCategory;
  fileSize: number; // In bytes
  mimeType: string; // Validated MIME type
  isPrivate: boolean; // Must always be true for patient records
  attachedToDocType: 'Patient';
  patientId: string; // e.g. "PAT-2026-00042"
  patientName?: string;
  uploadedBy: {
    userId: string;
    email: string;
    role: 'patient' | 'doctor' | 'dietitian' | 'receptionist' | 'admin' | 'system';
  };
  status: DocumentLifecycleStatus;
  reviewNotes?: string;
  creation: string; // ISO 8601
  modified: string; // ISO 8601
}
```

### 1.2 Binary File Payload Contract (`FileUploadInput`)

```typescript
export interface FileUploadInput {
  file: File | Blob;
  patientId: string;
  category: DocumentCategory;
  status?: DocumentLifecycleStatus;
  reviewNotes?: string;
}
```

---

## 2. ERPNext DocType Mapping (`File` DocType)

We map the domain `ClinicalDocument` to the native Frappe `File` DocType non-destructively (Constitution Principle IV).

| Domain Field | ERPNext `File` Field | Type | Description |
|---|---|---|---|
| `id` | `name` | Data (Primary Key) | Auto-generated hash/identifier |
| `fileName` | `file_name` | Data | Preserved file name |
| `fileUrl` | `file_url` | Data | Relative private path (e.g. `/private/files/...`) |
| `fileSize` | `file_size` | Int | File size in bytes |
| `isPrivate` | `is_private` | Check (1 / 0) | **Mandatory: 1** for patient files |
| `attachedToDocType` | `attached_to_doctype` | Link (`DocType`) | `'Patient'` |
| `patientId` | `attached_to_name` | Dynamic Link | e.g. `'PAT-2026-00042'` |
| `fileCategory` | `file_category` | Select / Custom Field | Canonical document categories |
| `status` | `custom_document_status` | Select / Custom Field | `'pending_review'`, `'approved'`, `'rejected'`, `'archived'` |
| `creation` | `creation` | Datetime | MariaDB timestamp |

---

## 3. Zod Validation Schemas

Boundary validation schemas (Constitution Principle VI):

```typescript
import { z } from 'zod';

export const DocumentCategorySchema = z.enum([
  'Diet Plan',
  'Lab Test / InBody',
  'Radiology & Scans',
  'Prescription',
  'General Document',
]);

export const DocumentLifecycleStatusSchema = z.enum([
  'pending_review',
  'approved',
  'rejected',
  'archived',
]);

export const AllowedMimeTypeSchema = z.enum([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const UploadFileMetadataSchema = z.object({
  patientId: z.string().min(3).max(64),
  category: DocumentCategorySchema.default('Diet Plan'),
  status: DocumentLifecycleStatusSchema.default('approved'),
  notes: z.string().max(500).optional(),
});

export const DocumentFilterSchema = z.object({
  patientId: z.string().optional(),
  category: DocumentCategorySchema.optional(),
  status: DocumentLifecycleStatusSchema.optional(),
  limit: z.number().int().min(1).max(100).default(50),
  page: z.number().int().min(1).default(1),
});
```

---

## 4. State Lifecycle Transitions

```mermaid
stateDiagram-v2
    [*] --> pending_review: Patient Upload or Draft Staff Upload
    [*] --> approved: Approved Staff Upload or Auto-Ingested Webhook
    pending_review --> approved: Doctor / Dietitian Review & Approval
    pending_review --> rejected: Doctor / Dietitian Rejection (with notes)
    approved --> archived: Replaced by New Plan / Closed Record
    rejected --> [*]
    archived --> [*]
```

### State Rules:
1. **`pending_review`**:
   - Visible to Patient as "قيد التدقيق" (In Review).
   - Visible to Staff with badge on Cockpit and Patient Quick Card.
   - Does NOT trigger automated patient delivery notification.
2. **`approved`**:
   - Fully visible to Patient on Portal Dashboard.
   - Triggers `diet_plan_ready` or `document_approved` notification via email / WhatsApp.
3. **`rejected`**:
   - Retained in audit history with rejection reason.
   - Hidden from primary patient feed, marked with reason in staff vault.
