# File Hub & Multi-Dimensional Clinical Media Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the legacy "ERPNext Vault / خزينة المستندات" into an extensible, data-driven **File Hub (مركز الملفات والمستندات)** using a 4-dimensional taxonomy inspired by `mdiprove-local` (`main_category`, `sub_category`, `special_category`, `tags`), powered by a seedable JSON dataset, cascading dropdowns, and category-filtered views.

**Architecture:** 
1. **Data-Driven Taxonomy Engine (`src/data/file-hub-taxonomy.json` & `src/modules/admin/taxonomy-service.ts`):** Decouples category definitions from code schemas. Uses a seedable bilingual taxonomy with canonical slugs, hierarchical cascading (`main_category` -> `sub_category`), special behavior flags, and dynamic tag indexing.
2. **Core Service Layer (`src/modules/admin/file-hub.ts`):** Interacts with ERPNext's polymorphic `File` DocType. Fixes legacy notification leakage by restricting `dispatchDietPlanNotification` strictly to `Diet Plan` approvals. Supports pagination (`page`, `pageSize`), status filtering, and metadata mapping.
3. **API & Actions Layer (`src/actions/admin.ts` & `src/app/api/webhooks/diet-plans/route.ts`):** Type-safe upload and approval server actions with multi-tag revalidation (`/admin/files`, `doctype-file`, `patient-${id}`) and updated webhook ingestion.
4. **Presentation & Cascading UI (`src/app/admin/files/page.tsx` & components):** Dynamic filter tabs, real-time category counter chips, context-aware action buttons, media gallery grid mode, and cascading dropdown upload form.

**Tech Stack:** Next.js 15 (App Router, Server Actions, Suspense), TypeScript, Tailwind CSS, Lucide Icons, shadcn/ui (`Card`, `Table`, `Badge`, `Tabs`, `Button`, `Input`), ERPNext / Marley HMS REST API, Redis, Vitest.

---

## Global Constraints

- **Strict English Communication:** All development logs, plans, and technical reasoning must remain in English per the workspace policy in `AGENTS.md`.
- **No Hardcoded Schemas for Dynamic Taxonomies:** Categories must never be constrained by a static string literal array in Zod schemas. They must be loaded dynamically from `taxonomy-service.ts` backed by `file-hub-taxonomy.json` and cached in Redis.
- **Zero Banking/Financial Idioms:** Purge all references to "Vault", "خزينة", and "إيداع". Use "File Hub", "مركز الملفات", "رفع / إرفاق", and "تاريخ الرفع".
- **Preserve Backwards Routing:** Redirect `/admin/documents` seamlessly to `/admin/files`.
- **Notification Safety Invariant:** Approval notifications to patients MUST ONLY fire when `sub_category === 'diet_plan'` or `file_category === 'Diet Plan'`. Never fire diet plan notifications for lab tests or contracts.

---

## Review Focus

1. **Cascading Dropdowns:** Changing `main_category` in the upload form must immediately filter available `sub_category` choices and reset invalid selections.
2. **Approval Notification Guard:** Verify via automated test that approving a `Lab Report` does NOT trigger `dispatchDietPlanNotification`.
3. **Webhook Route Compatibility:** Ensure `src/app/api/webhooks/diet-plans/route.ts` correctly imports and executes using the new `file-hub.ts` service without breaking HMAC signature checks.
4. **Pagination Under Load:** Verify `listFileHubDocuments` correctly forwards `limit_start` and `limit_page_length` to ERPNext REST API.
5. **Legacy Category Compatibility:** Documents in ERPNext tagged with legacy categories (e.g. `'Lab Test / InBody'`) must map safely into the diagnostics main category.

---

## File Structure Plan

```
src/
├── data/
│   └── file-hub-taxonomy.json               ← Seedable 4-dimensional taxonomy dataset
├── modules/admin/
│   ├── taxonomy-service.ts                  ← Dynamic taxonomy loader, validation & Redis caching
│   ├── file-hub.ts                          ← Unified service (replacing document-vault.ts)
│   └── document-vault.ts                    ← Backwards-compatibility re-exports with @deprecated
├── app/
│   ├── api/webhooks/diet-plans/
│   │   └── route.ts                         ← Webhook import update to file-hub.ts
│   └── admin/
│       ├── documents/
│       │   └── page.tsx                     ← Permanent Redirect to /admin/files
│       └── files/
│           └── page.tsx                     ← File Hub (Metadata export, Suspense, Stats & Filters)
├── actions/
│   └── admin.ts                             ← uploadFileAction, approveFileAction & route revalidation
├── components/admin/
│   ├── AdminSidebar.tsx                     ← Rebranded navigation group to "file-hub"
│   ├── ApproveDocumentBtn.tsx               ← Context-aware button label based on category
│   └── files/
│       ├── FileHubStats.tsx                 ← Metric counters per main_category
│       ├── FileCategoryTabs.tsx             ← Dynamic tab bar driven by main_category slugs
│       ├── FileHubTable.tsx                 ← Normalized data table with tags & category badges
│       ├── UploadFileForm.tsx               ← Cascading dynamic dropdowns + Tag input
│       └── MediaGalleryGrid.tsx             ← Visual grid for photos/videos
test/
├── admin-file-hub.test.ts                   ← Service layer, notification guards & taxonomy tests
└── admin-sidebar.test.ts                    ← Navigation route assertions
```

---

## Implementation Tasks

### Task 1: Taxonomy Dataset & Dynamic Service

**Files:**
- Create: `src/data/file-hub-taxonomy.json`
- Create: `src/modules/admin/taxonomy-service.ts`
- Test: `test/admin-file-hub.test.ts`

- [ ] **Step 1: Write unit tests for taxonomy resolution and fallback mapping**
  Assert that:
  - `getFileTaxonomy()` returns the structured 4-dimensional taxonomy.
  - `getSubcategoriesByMain(mainSlug)` filters correctly.
  - Legacy strings like `'Lab Test / InBody'` resolve into `diagnostics` / `lab_test_inbody`.

- [ ] **Step 2: Create `src/data/file-hub-taxonomy.json`**
  Structure modeled after `mdiprove-local`'s `documentTypesAllData.json`:
  ```json
  {
    "main_categories": [
      {
        "slug": "clinical",
        "name": { "ar": "الخطط والبروتوكولات العلاجية", "en": "Clinical Plans & Protocols" },
        "icon": "Stethoscope",
        "color": "emerald",
        "subcategories": [
          { "slug": "diet_plan", "name": { "ar": "خطة غذائية", "en": "Diet Plan" }, "requires_review": true },
          { "slug": "training_program", "name": { "ar": "برنامج تدريبي", "en": "Training Program" }, "requires_review": false },
          { "slug": "follow_up_protocol", "name": { "ar": "بروتوكول متابعة", "en": "Follow-up Protocol" }, "requires_review": false }
        ]
      },
      {
        "slug": "diagnostics",
        "name": { "ar": "التحاليل والفحوصات الطبية", "en": "Labs & Diagnostics" },
        "icon": "Microscope",
        "color": "sky",
        "subcategories": [
          { "slug": "lab_report", "name": { "ar": "تقرير تحاليل مخبرية", "en": "Lab Report" }, "requires_review": false },
          { "slug": "inbody_scan", "name": { "ar": "فحص InBody وتركيب الجسم", "en": "InBody Scan" }, "requires_review": false },
          { "slug": "medical_imaging", "name": { "ar": "أشعة وتصوير طبي", "en": "Medical Imaging" }, "requires_review": false },
          { "slug": "prescription", "name": { "ar": "روشتة طبية", "en": "Prescription" }, "requires_review": false }
        ]
      },
      {
        "slug": "media",
        "name": { "ar": "الوسائط وصور التقدم", "en": "Media & Progress" },
        "icon": "Camera",
        "color": "amber",
        "subcategories": [
          { "slug": "progress_photo", "name": { "ar": "صورة متابعة وقياسات", "en": "Progress Photo" }, "requires_review": false },
          { "slug": "exercise_video", "name": { "ar": "فيديو أداء تمرين", "en": "Exercise Video" }, "requires_review": false },
          { "slug": "educational_content", "name": { "ar": "محتوى تثقيفي", "en": "Educational Content" }, "requires_review": false }
        ]
      },
      {
        "slug": "governance",
        "name": { "ar": "المستندات الإدارية والقانونية", "en": "Administrative & Legal" },
        "icon": "FileCheck",
        "color": "purple",
        "subcategories": [
          { "slug": "subscription_contract", "name": { "ar": "عقد اشتراك", "en": "Subscription Contract" }, "requires_review": false },
          { "slug": "consent_form", "name": { "ar": "إقرار وموافقة طبية", "en": "Consent Form" }, "requires_review": false },
          { "slug": "general_document", "name": { "ar": "مستند عام", "en": "General Document" }, "requires_review": false }
        ]
      }
    ],
    "special_categories": [
      { "slug": "requires_doctor_review", "name": { "ar": "يتطلب مراجعة واعتماد أخصائي التغذية", "en": "Requires Dietitian Review" } },
      { "slug": "patient_visible", "name": { "ar": "مرئي للمشترك في تطبيق البوابة", "en": "Visible to Patient in Portal" } },
      { "slug": "transformation_showcase", "name": { "ar": "صالح لمعرض قصص النجاح (قبل/بعد)", "en": "Transformation Showcase Candidate" } },
      { "slug": "confidential_record", "name": { "ar": "ملف سري خاص بالطاقم الطبي", "en": "Confidential Staff Record" } }
    ]
  }
  ```

- [ ] **Step 3: Implement `src/modules/admin/taxonomy-service.ts`**
  Provide helper functions with Redis caching:
  - `getFileTaxonomy()`
  - `getMainCategories()`
  - `getSubcategoriesForMain(mainSlug)`
  - `resolveCategoryHierarchy(rawCategoryString)`

- [ ] **Step 4: Run tests**
  Run: `npx vitest run test/admin-file-hub.test.ts`

---

### Task 2: Core File Hub Service & Notification Invariant Fix

**Files:**
- Create: `src/modules/admin/file-hub.ts`
- Modify: `src/modules/admin/document-vault.ts` (re-exports with `@deprecated`)
- Modify: `src/app/api/webhooks/diet-plans/route.ts`
- Test: `test/admin-file-hub.test.ts`

- [ ] **Step 1: Write unit tests for notification guard and pagination**
  Assert that:
  - `approveFileHubDocument` only calls `dispatchDietPlanNotification` when document category is `Diet Plan` or `diet_plan`.
  - Approving any other document category resolves successfully without sending emails.
  - `listFileHubDocuments` forwards pagination and status parameters.

- [ ] **Step 2: Implement `src/modules/admin/file-hub.ts`**
  Define `ClinicalFile` interface:
  ```typescript
  export interface ClinicalFile {
    id: string;
    fileName: string;
    fileUrl: string;
    mainCategory: string;
    subCategory: string;
    specialCategories: string[];
    tags: string[];
    patientId: string;
    patientName?: string;
    status: 'approved' | 'pending_review' | 'rejected';
    creation: string;
  }
  ```
  Implement:
  - `listFileHubDocuments({ patientId, mainCategory, subCategory, status, page, pageSize })`
  - `uploadFileHubDocument(payload, actor)`
  - `approveFileHubDocument(documentId, patientId, actor)` with the critical category check:
    ```typescript
    if (fileCategory === 'Diet Plan' || fileCategory === 'diet_plan') {
      await dispatchDietPlanNotification(patientId);
    }
    ```

- [ ] **Step 3: Update `src/app/api/webhooks/diet-plans/route.ts`**
  Import `uploadFileHubDocument` instead of `uploadVaultDocument`.

- [ ] **Step 4: Update `src/modules/admin/document-vault.ts`**
  Re-export all functions and types from `file-hub.ts` with deprecation docstrings.

- [ ] **Step 5: Run tests**
  Run: `npx vitest run test/admin-file-hub.test.ts`

---

### Task 3: Server Actions & Cache Invalidation

**Files:**
- Modify: `src/actions/admin.ts`
- Test: `test/admin-file-hub.test.ts`

- [ ] **Step 1: Update Server Actions in `src/actions/admin.ts`**
  - Implement `uploadFileAction(data)` accepting `mainCategory`, `subCategory`, `specialCategories`, and `tags`.
  - Implement `approveFileAction(documentId, patientId)`.
  - Revalidate:
    ```typescript
    revalidatePath('/admin/files');
    revalidatePath('/admin/documents'); // Transition window
    revalidatePath('/admin/dashboard');
    revalidateTag(`patient-${patientId}`, { expire: 0 });
    revalidateTag('doctype-file', { expire: 0 });
    ```
  - Keep legacy action names as aliases for backwards compatibility.

- [ ] **Step 2: Run test suite**
  Run: `npx vitest run test/admin-file-hub.test.ts`

---

### Task 4: Admin Sidebar & Context-Aware Action Button

**Files:**
- Modify: `src/components/admin/AdminSidebar.tsx`
- Modify: `src/components/admin/ApproveDocumentBtn.tsx`
- Modify: `test/admin-sidebar.test.ts`

- [ ] **Step 1: Update `test/admin-sidebar.test.ts`**
  Assert that navigation contains `/admin/files` and group id `file-hub`.

- [ ] **Step 2: Rebrand sidebar in `src/components/admin/AdminSidebar.tsx`**
  Update group from `clinical-vault` to `file-hub`, label to `مركز الملفات والمرفقات`, and href to `/admin/files`.

- [ ] **Step 3: Update `src/components/admin/ApproveDocumentBtn.tsx`**
  Add `category?: string` prop.
  Display dynamic label:
  - Diet Plan: `"اعتماد وإشعار المريض"`
  - Lab / Imaging: `"اعتماد نتيجة الفحص"`
  - Other: `"اعتماد الملف"`

---

### Task 5: UI Components (Cascading Upload Form, Table, Tabs, Grid)

**Files:**
- Create: `src/components/admin/files/FileHubStats.tsx`
- Create: `src/components/admin/files/FileCategoryTabs.tsx`
- Create: `src/components/admin/files/FileHubTable.tsx`
- Create: `src/components/admin/files/UploadFileForm.tsx`
- Create: `src/components/admin/files/MediaGalleryGrid.tsx`

- [ ] **Step 1: Build `UploadFileForm.tsx` with dynamic cascading dropdowns and tag input**
  - Select Main Category &rarr; filters Sub Category dropdown.
  - Multi-select pills for `special_categories`.
  - Tag chips input (`tags: string[]`).
  - Submit button with spinner: `"رفع وحفظ الملف"`.

- [ ] **Step 2: Build `FileCategoryTabs.tsx` and `FileHubStats.tsx`**
  - Category count badges.
  - Fast URL query-string tabs (`?category=all`, `?category=clinical`, `?category=diagnostics`, `?category=media`, `?category=governance`, `?status=pending_review`).

- [ ] **Step 3: Build `FileHubTable.tsx` and `MediaGalleryGrid.tsx`**
  - Table shows: File Name, Patient ID, Category Badge, Tags, Upload Date (`تاريخ الرفع`), Context-aware action button.
  - Media Gallery Grid triggers for media categories with image thumbnails and video preview tags.

---

### Task 6: Hub Page Assembly, Metadata & Route Migration

**Files:**
- Create: `src/app/admin/files/page.tsx`
- Modify: `src/app/admin/documents/page.tsx`
- Modify: `src/app/admin/dashboard/page.tsx`

- [ ] **Step 1: Implement `src/app/admin/files/page.tsx`**
  - Export Next.js `metadata = { title: 'مركز الملفات والمرفقات | NutriShift Admin' }`.
  - Wrap data loading in `<Suspense>` boundary.
  - Guard route with `requireStaff('admin', 'receptionist', 'dietitian')`.

- [ ] **Step 2: Set up permanent redirect in `src/app/admin/documents/page.tsx`**
  ```typescript
  import { redirect } from 'next/navigation';
  export default function LegacyDocumentsRedirect() {
    redirect('/admin/files');
  }
  ```

- [ ] **Step 3: Update `src/app/admin/dashboard/page.tsx`**
  Import `listFileHubDocuments` and point the pending review widget to `/admin/files?status=pending_review`.

- [ ] **Step 4: Execute full test suite and build verification**
  Run: `npx vitest run` and `npx tsc --noEmit`.

---

## Verification Plan

### Automated Testing
```powershell
npx vitest run test/admin-file-hub.test.ts
npx vitest run test/admin-sidebar.test.ts
npx tsc --noEmit
```

### Manual Verification Checklist
1. **Language & Branding:** Verify that all UI headers show "File Hub" / "مركز الملفات" with no trace of "Vault" or "خزينة".
2. **Cascading Dropdowns:** Open the upload form, select "التحاليل والفحوصات الطبية", verify that the subcategory dropdown updates to show only diagnostic options.
3. **Tags & Special Flags:** Upload a test document with tags `["keto", "inbody-770"]` and flag `requires_doctor_review`. Confirm they appear in table badges.
4. **Notification Invariant:** Approve a test `Lab Report` &rarr; verify in logs that NO diet plan email notification is dispatched.
5. **Legacy Redirection:** Navigate to `/admin/documents` &rarr; verify immediate 307/308 redirect to `/admin/files`.
