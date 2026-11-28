# InBody Report View Modal & Table Action Split Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Open a read-only categorized clinical metrics modal (`InBodyReportViewModal`) when clicking the View (`Eye` icon) action on a patient's InBody history row, while providing a separate Edit (`Pencil` icon) action in both the table row (with hover tooltips showing full text) and inside the View Modal.

**Architecture:** Extract pure display-model helpers (`inbody-report-display.ts`) that map a `PatientInBodyAssessmentRecord` to its matching device template (`INBODY_H30_BASIC_TEMPLATE` or `INBODY_H40_BASIC_TEMPLATE`), flatten `extendedMetricsJson`, derive `smmPercent` when missing, and format symmetry codes cleanly. Build `InBodyReportViewModal` reusing `groupAndSortFieldsByCategory`, `BilingualFieldLabel`, and `InBodyReportPrintDialog`, then update `PatientInBodyHistoryTable` and `PatientProfileWorkspace` to wire the icon-only hover-labeled actions and modal state.

**Tech Stack:** Next.js App Router, React 19, TypeScript (`strict: true`), Tailwind CSS, Radix UI (`Dialog`, `HoverCard`), `lucide-react`, Vitest, React Testing Library / `react-dom/server`.

**Spec:** `docs/superpowers/specs/2026-11-26-inbody-report-view-modal-design.md`

## Global Constraints

- Follow `.agents/rules/engineering-principles.md`: `strict: true`, no `any`, functions `<= 20` lines, max nesting depth `3`, no hardcoded UI labels (all strings in `src/copy/diagnostics.en.ts` and `src/copy/diagnostics.ar.ts`).
- Follow `.agents/rules/code-patterns.md`: Nutrishift light clinical modal theme (`bg-white`, `#1C3B2B` forest green, `#C59B48` ochre gold, RTL/LTR via `LOCALE_CONFIG.dirByUiLocale[locale]`).
- Keep `PatientInBodyHistoryTable` compatible with existing callers/tests that only pass `assessments` and `locale` (optional patient demographic props).
- Keep the Edit `<Link>` href pointing to `DIAGNOSTICS_CONFIG.routes.adminReportReview(row.serviceReportId)` in `PatientInBodyHistoryTable`.
- Verification gate before completion: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

## Review Focus

- **Symmetry code `0` vs null:** `upperLower`, `upper`, and `lower` use `0` for "Balanced"; falsy checks (`!val`) would render `'—'` instead of `'Balanced'`/`'متوازن'`. Tests must cover `0` values explicitly.
- **Technical metadata leakage:** `INBODY_H40_BASIC_TEMPLATE` includes `extendedMetricsJson`, `deviceModel`, and `externalScanId` in `notes_metadata`; `InBodyReportViewModal` must not render raw `[object Object]` JSON blobs in metric grids.
- **Table overflow clipping:** `PatientInBodyHistoryTable` wraps `<Table>` in `overflow-x-auto`; hover tooltips for the `Eye` and `Pencil` icon buttons must use portal-backed `HoverCard` (plus `aria-label` and `title`) so tooltips are never clipped.
- **H30 vs H40 template selection:** Records with `deviceModel === 'H40'` or extended metrics (`softLeanMassKg`, `legMuscleLevel`, `upperLower`, `upper`, `lower`) must select `INBODY_H40_BASIC_TEMPLATE`; standard records select `INBODY_H30_BASIC_TEMPLATE`.
- **Null/optional fields & missing `documentId`:** Assessments without `documentId` or `notes` or optional metrics must render clean `'—'` placeholders and omit the source document link without throwing.

---

### Task 1: Add Bilingual Copy Keys for View Modal and Edit Action

**Files:**
- Modify: `src/copy/diagnostics.en.ts:138-165`
- Modify: `src/copy/diagnostics.ar.ts:140-167`

**Interfaces:**
- Produces keys on `diagnosticsCopyEn.patientInBody` & `diagnosticsCopyAr.patientInBody`:
  - `editReportLabel: string`
  - `viewModal: { readonly title: string; readonly deviceLabel: string; readonly verifiedByLabel: string; readonly captureMethodLabel: string; readonly assessedAtLabel: string; readonly openSourceDocument: string; readonly editReportButton: string; readonly printReportButton: string; readonly closeButton: string; readonly clinicalNotesLabel: string; readonly notRecorded: string }`

- [ ] **Step 1: Add `editReportLabel` and `viewModal` copy keys to `src/copy/diagnostics.en.ts` and `src/copy/diagnostics.ar.ts`**

Add inside `patientInBody` right after `openReportLabel`:
- English (`diagnostics.en.ts`): `editReportLabel: 'Edit Report'`, `viewModal` strings (`title: 'InBody Body Composition Report'`, `deviceLabel: 'Device'`, `verifiedByLabel: 'Verified By'`, `captureMethodLabel: 'Capture Method'`, `assessedAtLabel: 'Assessment Date'`, `openSourceDocument: 'View Source Scan'`, `editReportButton: 'Edit Report'`, `printReportButton: 'Print Report'`, `closeButton: 'Close'`, `clinicalNotesLabel: 'Clinical Notes'`, `notRecorded: '—'`).
- Arabic (`diagnostics.ar.ts`): `editReportLabel: 'تعديل التقرير'`, matching `viewModal` Arabic strings (`title: 'تقرير قياس مكونات الجسم (InBody)'`, `deviceLabel: 'الجهاز'`, `verifiedByLabel: 'المعتمد'`, `captureMethodLabel: 'طريقة الالتقاط'`, `assessedAtLabel: 'تاريخ الفحص'`, `openSourceDocument: 'عرض المستند الأصلي'`, `editReportButton: 'تعديل التقرير'`, `printReportButton: 'طباعة التقرير'`, `closeButton: 'إغلاق'`, `clinicalNotesLabel: 'ملاحظات إكلينيكية'`, `notRecorded: '—'`).

- [ ] **Step 2: Run type-check to verify `DiagnosticsCopy` structural parity**

Run: `pnpm type-check`
Expected: PASS with zero errors (enforcing `diagnosticsCopyAr satisfies DiagnosticsCopy`).

---

### Task 2: Pure Display Model Helpers (`inbody-report-display.ts`)

**Files:**
- Create: `src/components/admin/patients/inbody/inbody-report-display.ts`
- Test: `src/components/admin/patients/inbody/__tests__/inbody-report-display.test.ts`

**Interfaces:**
- Produces:
  - `export interface InBodyDisplayModel { readonly templateTitle: string; readonly fields: readonly ServiceReportFieldDef[]; readonly values: Readonly<Record<string, unknown>>; readonly notes: string | null }`
  - `export function resolveAssessmentTemplate(assessment: PatientInBodyAssessmentRecord): ServiceReportTemplate`
  - `export function buildInBodyDisplayModel(assessment: PatientInBodyAssessmentRecord, locale: AdminUiLocale): InBodyDisplayModel`
  - `export function formatInBodyDisplayValue(field: ServiceReportFieldDef, rawValue: unknown, copy: DiagnosticsCopy): string`
  - `export function resolveMetricGroupCopy(category: DiagnosticMetricCategoryKey, groupsCopy: DiagnosticsCopy['patientInBody']['groups']): { readonly title: string; readonly subtitle: string }`

- [ ] **Step 1: Write the failing unit tests in `src/components/admin/patients/inbody/__tests__/inbody-report-display.test.ts`**

Test assertions:
1. `resolveAssessmentTemplate` selects `INBODY_H40_BASIC_TEMPLATE` when `deviceModel === 'H40'` or `extendedMetricsJson` has H40 keys (`softLeanMassKg`), and `INBODY_H30_BASIC_TEMPLATE` otherwise.
2. `buildInBodyDisplayModel` merges core `PatientInBodyAssessmentRecord` fields with `extendedMetricsJson`, derives `smmPercent` when absent (`smmKg / weightKg * 100` rounded to 1 decimal), excludes `extendedMetricsJson` key from `values`, and extracts `notes`.
3. `formatInBodyDisplayValue` formats `0` for `upperLower` as `Balanced (Normal)` / `متوازن (طبيعي)` (never `'—'`), formats `1` for `upper` / `lower` as `Imbalanced` / `غير متناسق`, formats numbers with units or raw string, and returns `'—'` for `null`/`undefined`/`''`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/admin/patients/inbody/__tests__/inbody-report-display.test.ts`
Expected: FAIL because `inbody-report-display.ts` does not exist yet.

- [ ] **Step 3: Implement `src/components/admin/patients/inbody/inbody-report-display.ts`**

Keep every helper `<= 20` lines, shallow nesting `<= 3`, no `any`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/admin/patients/inbody/__tests__/inbody-report-display.test.ts`
Expected: PASS (all cases green).

---

### Task 3: Categorized Read-Only `InBodyReportViewModal` Component

**Files:**
- Create: `src/components/admin/patients/inbody/InBodyReportViewModal.tsx`
- Test: `src/components/admin/patients/inbody/__tests__/InBodyReportViewModal.test.tsx`

**Interfaces:**
- Consumes: `buildInBodyDisplayModel`, `formatInBodyDisplayValue`, `resolveMetricGroupCopy` from `./inbody-report-display`, `groupAndSortFieldsByCategory` from `@/modules/service-reports/domain/metric-category.registry`, `BilingualFieldLabel`, `InBodyReportPrintDialog`.
- Produces:
  - `export interface InBodyReportViewModalProps { readonly assessment: PatientInBodyAssessmentRecord | null; readonly isOpen: boolean; readonly onClose: () => void; readonly locale?: AdminUiLocale; readonly patientName?: string | null; readonly patientCode?: string | null; readonly patientAge?: number | null; readonly patientGender?: string | null }`
  - `export function InBodyReportViewModal(props: InBodyReportViewModalProps): React.ReactElement | null`

- [ ] **Step 1: Write the failing component tests in `src/components/admin/patients/inbody/__tests__/InBodyReportViewModal.test.tsx`**

Test assertions (using `renderToStaticMarkup` with `Dialog` mock or closed/open verification — check how `PatientInBodyCaptureModal.test.tsx` tests Radix `Dialog`!):
Let's ensure the test verifies:
1. Returns `null` when `assessment` is `null` or `isOpen` is `false`.
2. Renders categorized metric groups (`basic_measurements`, `muscles_data`, `fats_data`, `metabolism_score`, and `segmental_symmetry` for H40) with read-only values, bilingual labels, and formatted symmetry text for `0`.
3. Renders the **Edit Report** link pointing to `DIAGNOSTICS_CONFIG.routes.adminReportReview(assessment.serviceReportId)`, the **Print Report** button, and the source document link (`DIAGNOSTICS_CONFIG.routes.storageFileProxy(assessment.documentId) + '?action=view'`) when `documentId` is non-null (and omits it when `null`).
4. Does not render editable `<input>` elements inside the read-only modal body.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/admin/patients/inbody/__tests__/InBodyReportViewModal.test.tsx`
Expected: FAIL because `InBodyReportViewModal.tsx` does not exist yet.

- [ ] **Step 3: Implement `src/components/admin/patients/inbody/InBodyReportViewModal.tsx`**

Design structure (small focused sub-components so every function stays `<= 20` lines):
- `ModalHeaderBanner`: `#1C3B2B` forest green / `#C59B48` ochre accent or clean light clinical header (`bg-white` dialog with `border-[#1C3B2B]/15`), showing title, patient name/code, `assessedAt`, `deviceModel`, `captureMethods[assessment.captureMethod]`, `isPinned` badge, and `verifiedBy`.
- `CategorizedReadOnlyMetrics`: iterates `groupAndSortFieldsByCategory(displayModel.fields)` filtering out `'notes_metadata'`, renders each category card with `group.style` (`cardBorder`, `cardBg`, `iconBg`, `iconText`), `BilingualFieldLabel` (with `metricInterpretations` hover info), and formatted read-only metric value + unit.
- Optional Clinical Notes card when `displayModel.notes` is non-empty.
- Footer action bar: **Close** button, **View Source Scan** link (if `assessment.documentId`), **Print Report** button (opens `InBodyReportPrintDialog`), and **Edit Report** primary `<Link>` to `DIAGNOSTICS_CONFIG.routes.adminReportReview(assessment.serviceReportId)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/admin/patients/inbody/__tests__/InBodyReportViewModal.test.tsx`
Expected: PASS.

---

### Task 4: Wire Icon-Only Hover Actions & Modal into `PatientInBodyHistoryTable` and `PatientProfileWorkspace`

**Files:**
- Modify: `src/components/admin/patients/PatientInBodyHistoryTable.tsx:1-205`
- Modify: `src/views/admin/patients/PatientProfileWorkspace.tsx:435-445`
- Modify: `src/app/admin/services/reports/__tests__/reports-views.test.ts:170-190`

**Interfaces:**
- `PatientInBodyHistoryTableProps` adds optional props: `readonly patientName?: string | null; readonly patientCode?: string | null; readonly patientAge?: number | null; readonly patientGender?: string | null`
- Table row Actions cell renders:
  1. `Eye` icon button wrapped in `<HoverCard openDelay={120} closeDelay={80}>` (`aria-label={patientInBody.openReportLabel}`, `title={patientInBody.openReportLabel}`, `data-testid={`view-inbody-report-${row.id}`}`) setting `viewReportTarget`. Hover card content displays `patientInBody.openReportLabel`.
  2. `Pencil` icon `<Link href={DIAGNOSTICS_CONFIG.routes.adminReportReview(row.serviceReportId)}>` wrapped in `<HoverCard openDelay={120} closeDelay={80}>` (`aria-label={patientInBody.editReportLabel}`, `title={patientInBody.editReportLabel}`, `data-testid={`edit-inbody-report-${row.id}`}`). Hover card content displays `patientInBody.editReportLabel`.
  3. Existing Pin / Unpin button.
- Renders `<InBodyReportViewModal>` controlled by `viewReportTarget`.

- [ ] **Step 1: Update `src/app/admin/services/reports/__tests__/reports-views.test.ts` to assert both View trigger and Edit link**

Add assertions checking that `PatientInBodyHistoryTable` HTML contains:
- `data-testid="view-inbody-report-inbody-10"` (or `aria-label` with `عرض التقرير`) as a `<button>`
- `data-testid="edit-inbody-report-inbody-10"` and `/admin/services/reports/11111111-1111-4111-8111-111111111111/review` as the separate Edit link.

- [ ] **Step 2: Run `reports-views.test.ts` to verify the new assertions fail before implementation**

Run: `pnpm vitest run src/app/admin/services/reports/__tests__/reports-views.test.ts`
Expected: FAIL on missing `view-inbody-report-inbody-10` / `edit-inbody-report-inbody-10`.

- [ ] **Step 3: Update `PatientInBodyHistoryTable.tsx` and `PatientProfileWorkspace.tsx`**

- Extract a small reusable `IconActionTooltip` helper inside `PatientInBodyHistoryTable.tsx` (DRY — shared by both View and Edit icon actions) wrapping `HoverCard` + `HoverCardTrigger` + `HoverCardContent` (`w-auto px-2.5 py-1 text-xs font-semibold`).
- Wire `viewReportTarget` state and render `<InBodyReportViewModal>`.
- Pass `patientName`, `patientCode`, `patientAge`, and `patientGender` from `PatientProfileWorkspace.tsx`.

- [ ] **Step 4: Run targeted tests and full verification gate**

Run:
```bash
pnpm vitest run src/components/admin/patients/inbody/__tests__/inbody-report-display.test.ts src/components/admin/patients/inbody/__tests__/InBodyReportViewModal.test.tsx src/app/admin/services/reports/__tests__/reports-views.test.ts
```
Then run the full verification gate:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
Expected: All lint, type-check, unit/integration tests, and production build pass with zero errors.
