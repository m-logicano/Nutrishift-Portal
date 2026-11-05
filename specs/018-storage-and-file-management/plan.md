# Implementation Plan: Comprehensive Clinical Storage and File Management System

**Branch**: `018-storage-and-file-management` | **Date**: 2026-11-04 | **Spec**: [specs/018-storage-and-file-management/spec.md](spec.md)

**Input**: Feature specification from `/specs/018-storage-and-file-management/spec.md`

---

## Summary

This plan addresses critical security and architectural gaps in the current document vault implementation:
1. **Binary Multipart Upload Engine**: Replaces the current manual `fileUrl` text input with a true drag-and-drop file upload engine supporting PDF, JPG, PNG, and WebP (up to 25MB) with progress tracking.
2. **Private Storage & HIPAA/GDPR Compliance**: Enforces `is_private: 1` on all patient documents stored in ERPNext, eliminating the current public exposure vulnerability.
3. **Authenticated Streaming Proxy**: Implements `/api/storage/files/[fileId]` to stream private files with strict RBAC/patient-ownership checks, security headers (`nosniff`, `sandbox`), and audit logging (`document.view`, `document.download`).
4. **Storage Provider Abstraction (`IStorageProvider`)**: Introduces an extensible adapter pattern allowing seamless swapping between ERPNext Private Storage, AWS S3/Cloudflare R2/MinIO, and Local Storage.
5. **File Hygiene & Magic Byte Validation**: Pure Node.js file signature sniffing to prevent malicious extension spoofing.
6. **Clinical Document Taxonomy & In-Browser Preview**: Canonical categorization (`Diet Plan`, `Lab Test / InBody`, `Radiology & Scans`, `Prescription`, `General Document`) and a seamless preview modal.

---

## Technical Context

**Language/Version**: TypeScript 5.x / Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Zod 3.x, Lucide React, shadcn/ui components (`Card`, `Dialog`, `Progress`, `Button`, `Badge`)  
**Storage**: ERPNext v15 Healthcare (MariaDB + Private File Storage at `/api/method/upload_file` and `/private/files/`), with extensible adapter for S3/MinIO  
**Testing**: Vitest co-located unit & integration tests (`test/modules/storage/`)  
**Target Platform**: Node.js runtime (server-only storage handlers and streaming route proxy)  
**Project Type**: Next.js Fullstack Web Application  
**Performance Goals**: File streaming latency < 50ms overhead over ERPNext upstream; zero buffering of 25MB files in memory  
**Constraints**: Zero public exposure of patient files (`is_private = 1`); strict fail-loud boundary validation; compliance with Constitution Principles I–VII  
**Scale/Scope**: ~10k patient files, up to 25MB per file, multi-role access (Admin, Doctor, Dietitian, Receptionist, Patient)  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Evaluation | Compliance Notes |
|---|---|---|
| **I. Fail Loud (Never Silent Fallbacks)** | **PASS** | All file validation errors, upload failures, and upstream timeouts throw explicit domain errors with structured metadata. No silent file swallowing or fallback to empty links. |
| **II. No Hardcoded Values** | **PASS** | All limits (25MB max size, allowed MIME types, magic byte signatures) are centralized in `src/config/storage.ts`. All Arabic copy and messages reside in `src/copy/storage.ts`. |
| **III. Plan Before Act** | **PASS** | Comprehensive plan and spec documented and verified before writing any implementation code. |
| **IV. Non-Destructive External Integration** | **PASS** | Uses standard Frappe `/api/method/upload_file` endpoint and standard `File` DocType custom fields (`custom_document_status`, `file_category`). No monkey-patching of ERPNext core. |
| **V. SOLID Architecture & View-Component Separation** | **PASS** | Storage interface (`IStorageProvider`) decouples domain from physical storage. Reusable UI dropzones live in `src/components/storage/`, while page views remain in route folders. |
| **VI. Strict Type Safety & Boundary Validation** | **PASS** | TypeScript `strict: true`. No `any`. All form inputs, metadata, and responses validated via Zod schemas. |
| **VII. Test-Driven Verification & Quality Gate** | **PASS** | Comprehensive tests for magic bytes, storage provider, authorization guards, and proxy streaming. Passes `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/018-storage-and-file-management/
├── spec.md              # Feature specification & user stories
├── plan.md              # Implementation plan (this file)
├── research.md          # Phase 0 decisions & gap analysis
├── data-model.md        # Phase 1 data entities, schemas & lifecycle
├── quickstart.md        # Phase 1 validation scenarios
└── contracts/           # Phase 1 API & Action contracts
    ├── storage-api.contract.ts
    └── storage-actions.contract.ts
```

### Source Code Layout

```text
src/
├── config/
│   └── storage.ts                                # Max sizes, MIME types, magic bytes, categories
├── copy/
│   └── storage.ts                                # Arabic localization and validation error strings
├── lib/
│   └── storage/
│       ├── magic-bytes.ts                        # Zero-dependency file signature sniffer
│       └── sanitize-filename.ts                  # Safe filename generator preserving Arabic metadata
├── modules/
│   └── storage/
│       ├── domain/
│       │   ├── storage-provider.interface.ts     # IStorageProvider contract
│       │   └── storage.types.ts                  # Domain types and Zod schemas
│       ├── infrastructure/
│       │   ├── erpnext-storage.provider.ts       # Frappe /api/method/upload_file adapter
│       │   └── local-storage.provider.ts         # Local/test storage adapter
│       └── application/
│           ├── upload-document.service.ts        # Upload orchestration, audit, notification
│           ├── get-file-stream.service.ts        # Authorization & proxy streaming
│           └── document-status.service.ts        # Review/approve/reject workflow
├── actions/
│   └── storage.ts                                # Server Actions: uploadDocument, approveDocument
├── app/
│   ├── api/
│   │   └── storage/
│   │       ├── upload/route.ts                   # Multipart upload route handler
│   │       └── files/[fileId]/route.ts           # Authenticated secure streaming proxy
│   └── admin/
│       └── documents/page.tsx                    # Enhanced admin documents vault
└── components/
    ├── admin/
    │   ├── UploadDocumentForm.tsx                # Upgraded with Drag & Drop dropzone
    │   └── DocumentPreviewDialog.tsx             # In-browser PDF & Image preview modal
    └── storage/
        ├── FileDropzone.tsx                      # Reusable drag-and-drop file picker
        └── DocumentBadge.tsx                     # Category & status indicators

test/
└── modules/
    └── storage/
        ├── magic-bytes.test.ts                   # File signature sniffer unit tests
        ├── storage-provider.test.ts              # Storage provider upload/stream tests
        └── file-proxy-auth.test.ts               # Proxy RBAC & ownership tests
```

---

## Complexity Tracking

No constitutional violations. Standard Clean Architecture and Hexagonal Ports & Adapters pattern.
