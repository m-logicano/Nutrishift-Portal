# File Hub — Implementation Plan
**Project:** Nutrishift Portal  
**Date:** 2026-10-31  
**Principles:** Fresh Start · Fail Loud · No Legacy Compatibility

> See full detailed plan with code samples in the Antigravity artifact:
> `brain/98ae85c3.../file-hub-implementation-plan.md`

---

## Execution Order

| # | Task | Key Deliverable |
|---|---|---|
| 0 | **Pre-Task** | ERPNext custom fields on `File` DocType (`custom_main_category`, `custom_tags`, `custom_special_flags`) |
| 1 | **Taxonomy Dataset** | `src/data/file-hub-taxonomy.json` · `src/modules/admin/taxonomy-service.ts` · tests |
| 2 | **Delete Legacy Code** | Remove `document-vault.ts`, `UploadDocumentForm.tsx`, `ApproveDocumentBtn.tsx`, `/admin/documents/` · Update clinic-settings · tsc gate |
| 3 | **Service Layer** | `src/modules/admin/file-hub.ts` — strict Zod schema, `listFileHubDocuments`, `uploadFileHubDocument`, `approveFileHubDocument` |
| 4 | **Rewire Consumers** | `actions/admin.ts` · `webhooks/diet-plans/route.ts` · `admin/dashboard/page.tsx` |
| 5 | **UI Components** | `src/components/admin/files/` — `ApproveFileBtn`, `UploadFileForm`, `FileHubTable`, `FileCategoryTabs`, `FileHubStats`, `MediaGalleryGrid` |
| 6 | **Hub Page** | `src/app/admin/files/page.tsx` — Server Component, no try/catch |
| 7 | **Sidebar** | Update group id → `file-hub`, href → `/admin/files`, icon → `FolderOpen` |
| 8 | **Verification** | `tsc --noEmit` · `vitest run` · `git grep` for vault references |

---

## Non-Negotiable Principles

1. **Fresh Start** — `document-vault.ts` and all legacy vault components are deleted outright. No re-exports, no bridges.
2. **Fail Loud** — No `|| 'default'`, no swallowed exceptions. Every unexpected state throws `Error('[FileHub] ...')`.
3. **Server-Only Taxonomy** — `taxonomy-service.ts` has `import 'server-only'`. Client Components receive taxonomy via props.
4. **ERPNext fields are required** — `FileDocSchema` declares `custom_main_category`, `custom_tags`, `custom_special_flags` as `z.string()` (not optional). Missing fields = Zod throw = visible error.
5. **GET before approve** — `approveFileHubDocument` fetches the file before PUT to validate `patientId` and read `file_category` for notification gating.

---

## Taxonomy (4 Main Categories)

| Main | Subcategories |
|---|---|
| `clinical` | `diet_plan`, `training_program`, `follow_up_protocol` |
| `diagnostics` | `lab_report`, `inbody_scan`, `medical_imaging`, `prescription` |
| `media` | `progress_photo`, `exercise_video`, `educational_content` |
| `governance` | `subscription_contract`, `consent_form`, `general_document` |

Special flags (cross-cutting): `patient_visible`, `requires_dietitian_review`, `transformation_showcase`, `confidential`

---

## Final Verification Commands

```powershell
npx tsc --noEmit
npx vitest run
git grep -n "document-vault\|uploadVaultDocument\|approveVaultDocument\|خزينة\|ERPNext Vault" -- src/
# Last command must return 0 results
```
