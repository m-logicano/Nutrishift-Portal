# Dynamic Multi-Device Body Composition & Collective InBody File Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a dynamic, multi-device body composition ingestion engine supporting InBody Dial H30, H40, and future analyzers with daily collective CSV parsing, duplicate scan locking (Option A), interactive multi-record review carousel, and longitudinal baseline pinning across Patient Profile Tab 1 (Dossier), Tab 3 (Documents), and Tab 6 (InBody).

**Architecture:** Hexagonal architecture using an open/closed `BodyCompositionDeviceRegistry` with typed specifications (H30, H40). A collective CSV parser extracts anonymous records, calculates deterministic `external_scan_id` fingerprints, and verifies database ownership. A dynamic modal (`PatientInBodyCaptureModal`) provides manual entry or file import with quick-selection filters ("Last 1", "Last 5", "All Unimported") and a multi-scan review slider. A pinning engine persists pinned baselines in MariaDB and mirrors a `< 1KB` snapshot to ERPNext `Patient.custom_pinned_inbody_json` for 0ms SSR dossier first-paint.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript (strict), MariaDB (InnoDB utf8mb4), ERPNext REST API, Zod, Tailwind CSS, Lucide icons, Vitest, React Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-22-inbody-multi-device-collective-import-design.md`

## Global Constraints
- `strict: true`, no `any`, no commented-out code, functions <= 20 lines where possible.
- No hardcoded strings: all Arabic and English copy in `src/copy/diagnostics.*.ts` and `src/copy/patient-profile.*.ts`.
- Server Actions for mutations only (Rule 15); failure-isolated ERPNext sync (failure in ERPNext vitals never aborts MariaDB transaction).
- Duplicate Policy (Option A): Scans already imported for the current patient or any other patient are strictly non-selectable in the candidate grid.
- Privacy: The collective daily CSV contains multiple patients' records; it is parsed transiently in-memory and never stored raw in a single patient's document ledger.

## Review Focus
1. Malformed CSV dates: timestamps not matching `YYYYMMDDHHmmss` must fail loudly with an informative error rather than storing corrupted `DATETIME`.
2. Cross-patient collision: an already-imported scan belonging to Patient A must be rejected by server validation even if manipulated on the client.
3. Missing patient height: when height is absent from CSV and patient vitals, BMI from device must still be preserved while ERPNext vital signs sync gracefully skips BMI calculation.
4. Out-of-bounds metrics: negative weights or PBF > 100 must fail Zod validation with friendly clinical error messages.
5. Concurrent pinning: pinning assessment must atomically clear any previous pinned assessment for that patient in MariaDB and ERPNext.

---

### Task 1: Database Schema Migration & InBody Assessment Repository Enhancement

**Files:**
- Modify: `src/server/db/schema.ts`
- Modify: `src/modules/service-reports/infrastructure/inbody-assessment.repo.ts`
- Test: `src/modules/service-reports/infrastructure/__tests__/inbody-assessment.repo.test.ts`

**Interfaces:**
- Consumes: MariaDB connection pool from `@/server/db/pool`.
- Produces: Enhanced `IInBodyAssessmentRepository` with `checkExistingScanOwnership`, `batchUpsertAssessments`, `setPinnedAssessment`, `clearPinnedAssessment`, `getPinnedAssessment`.

- [ ] **Step 1: Write the failing test for repository methods**
```typescript
// inbody-assessment.repo.test.ts
describe('InBodyAssessmentRepository Enhancements', () => {
  it('should detect existing scan ownership by scan ID', async () => {
    // assert checkExistingScanOwnership returns map of scanId -> { patientId, assessedAt }
  });
  it('should atomically pin an assessment and clear previous pinned', async () => {
    // assert setPinnedAssessment sets is_pinned=1 for target and 0 for others
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `pnpm test src/modules/service-reports/infrastructure/__tests__/inbody-assessment.repo.test.ts`
Expected: FAIL (methods not implemented).

- [ ] **Step 3: Update `src/server/db/schema.ts`**
Add `'device_file_import'` to `capture_method` ENUM and add columns:
`device_model VARCHAR(32) NOT NULL DEFAULT 'H30'`,
`external_scan_id VARCHAR(128) NULL UNIQUE`,
`extended_metrics_json JSON NULL`,
`is_pinned TINYINT(1) NOT NULL DEFAULT 0`,
`pinned_at DATETIME NULL`,
`pinned_by VARCHAR(128) NULL`.

- [ ] **Step 4: Implement repository methods in `inbody-assessment.repo.ts`**
Implement `checkExistingScanOwnership(scanIds: string[])`, `batchUpsertAssessments(records: UpsertInBodyAssessmentInput[])`, `setPinnedAssessment(...)`, `clearPinnedAssessment(...)`, and `getPinnedAssessment(...)`.

- [ ] **Step 5: Run tests and verify they pass**
Run: `pnpm test src/modules/service-reports/infrastructure/__tests__/inbody-assessment.repo.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**
```bash
git add src/server/db/schema.ts src/modules/service-reports/infrastructure/inbody-assessment.repo.ts src/modules/service-reports/infrastructure/__tests__/inbody-assessment.repo.test.ts
git commit -m "feat(diagnostics): enhance inbody assessment repository with scan ownership and pinning"
```

---

### Task 2: Multi-Device Domain Registry & Device Specifications (H30 & H40)

**Files:**
- Create: `src/modules/service-reports/domain/body-composition-device.types.ts`
- Create: `src/modules/service-reports/domain/pinned-inbody.types.ts`
- Create: `src/modules/service-reports/domain/specs/inbody-h30.spec.ts`
- Create: `src/modules/service-reports/domain/specs/inbody-h40.spec.ts`
- Create: `src/modules/service-reports/infrastructure/device-registry/body-composition-device.registry.ts`
- Create: `src/modules/service-reports/templates/inbody-h40-basic.template.ts`
- Test: `src/modules/service-reports/infrastructure/device-registry/__tests__/body-composition-device.registry.test.ts`

**Interfaces:**
- Consumes: Diagnostics bounds from `@/config/diagnostics`.
- Produces: `bodyCompositionDeviceRegistry` exposing `getDeviceSpec(model)`, `detectDeviceFromHeaders(headers)`, and registered H30/H40 specs.

- [ ] **Step 1: Write failing registry and spec tests**
```typescript
// body-composition-device.registry.test.ts
describe('BodyCompositionDeviceRegistry', () => {
  it('should detect H40 from headers signature', () => {
    const headers = ['Date', 'Measurement device.', 'Soft Lean Mass(kg)', 'Leg Muscle Level(Level)'];
    const spec = bodyCompositionDeviceRegistry.detectDeviceFromHeaders(headers);
    expect(spec?.model).toBe('H40');
  });
  it('should parse H40 row values into canonical and extended metrics', () => {
    const spec = bodyCompositionDeviceRegistry.getDeviceSpec('H40');
    const result = spec.parseRow({ 'Weight(kg)': '98.0', 'Soft Lean Mass(kg)': '63.1' });
    expect(result.weightKg).toBe(98.0);
    expect(result.extendedMetrics?.softLeanMassKg).toBe(63.1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `pnpm test src/modules/service-reports/infrastructure/device-registry/__tests__/body-composition-device.registry.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement device types, specs, and registry**
Implement `body-composition-device.types.ts`, `pinned-inbody.types.ts`, `inbody-h30.spec.ts`, `inbody-h40.spec.ts`, and `body-composition-device.registry.ts`. Register `INBODY_H40_BASIC_TEMPLATE` in `serviceReportTemplateRegistry`.

- [ ] **Step 4: Run tests and verify they pass**
Run: `pnpm test src/modules/service-reports/infrastructure/device-registry/__tests__/body-composition-device.registry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/modules/service-reports/domain/ src/modules/service-reports/infrastructure/device-registry/ src/modules/service-reports/templates/inbody-h40-basic.template.ts
git commit -m "feat(diagnostics): add multi-device registry with InBody H30 and H40 specifications"
```

---

### Task 3: InBody Collective CSV Parser & Deduplication Service

**Files:**
- Create: `src/modules/service-reports/infrastructure/parsers/inbody-collective-csv.parser.ts`
- Test: `src/modules/service-reports/infrastructure/parsers/__tests__/inbody-collective-csv.parser.test.ts`

**Interfaces:**
- Consumes: Device specifications from `bodyCompositionDeviceRegistry`.
- Produces: `InBodyCollectiveCsvParser.parse(csvContent: string): ParsedCollectiveReport`.

- [ ] **Step 1: Write failing parser tests using real CSV data from `InBody-20261122.csv`**
```typescript
// inbody-collective-csv.parser.test.ts
const sampleCsv = `Date,Measurement device.,Weight(kg),Skeletal Muscle Mass(kg),Soft Lean Mass(kg),Body Fat Mass(kg),BMI(kg/m²),Percent Body Fat(%),Basal Metabolic Rate(kcal),InBody Score,Waist Hip Ratio,Visceral Fat Level(Level),Upper-Lower,Upper,Lower,Leg Muscle Level(Level)
20261121012314,H40,98.0,38.0,63.1,31.2,32.2,31.8,1813,71.0,1.03,14.0,1,0,0,7.0`;

describe('InBodyCollectiveCsvParser', () => {
  it('should parse collective H40 CSV and construct externalScanId', () => {
    const report = InBodyCollectiveCsvParser.parse(sampleCsv);
    expect(report.deviceModel).toBe('H40');
    expect(report.scans).toHaveLength(1);
    expect(report.scans[0].externalScanId).toBe('H40-20261121012314');
    expect(report.scans[0].assessedAt).toBe('2026-11-21T01:23:14.000Z');
    expect(report.scans[0].metrics.weightKg).toBe(98.0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `pnpm test src/modules/service-reports/infrastructure/parsers/__tests__/inbody-collective-csv.parser.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `InBodyCollectiveCsvParser`**
Implement parsing logic: delimiter handling (comma/semicolon), header normalization, device signature detection, date string conversion (`YYYYMMDDHHmmss` -> ISO), numeric conversion, and bounds validation.

- [ ] **Step 4: Run tests and verify they pass**
Run: `pnpm test src/modules/service-reports/infrastructure/parsers/__tests__/inbody-collective-csv.parser.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/modules/service-reports/infrastructure/parsers/
git commit -m "feat(diagnostics): implement collective InBody CSV parser with date and device normalization"
```

---

### Task 4: Server Actions for Parse, Batch Ingestion, and Pinning

**Files:**
- Create: `src/actions/inbody-capture.ts`
- Test: `src/actions/__tests__/inbody-capture.action.test.ts`

**Interfaces:**
- Consumes: Parser, repository, ERPNext client, session auth.
- Produces: `parseCollectiveScanFileAction`, `batchImportPatientInBodyAction`, `pinPatientInBodyAction`, `unpinPatientInBodyAction`.

- [ ] **Step 1: Write failing server action tests**
```typescript
// inbody-capture.action.test.ts
describe('inbody-capture actions', () => {
  it('should parse file and flag existing scans with Option A duplicate status', async () => {
    // test parseCollectiveScanFileAction
  });
  it('should reject importing a scan owned by another patient', async () => {
    // test batchImportPatientInBodyAction cross-patient security check
  });
  it('should batch import selected scans and isolate ERPNext sync failure', async () => {
    // test batchImportPatientInBodyAction transaction
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `pnpm test src/actions/__tests__/inbody-capture.action.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `inbody-capture.ts` Server Actions**
Implement `parseCollectiveScanFileAction`, `batchImportPatientInBodyAction` (with Option A duplicate check, MariaDB batch write, detached ERPNext vital signs sync), `pinPatientInBodyAction` (MariaDB atomic pin + ERPNext `< 1KB` custom field snapshot update), and `unpinPatientInBodyAction`.

- [ ] **Step 4: Run tests and verify they pass**
Run: `pnpm test src/actions/__tests__/inbody-capture.action.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/actions/inbody-capture.ts src/actions/__tests__/inbody-capture.action.test.ts
git commit -m "feat(diagnostics): add inbody-capture server actions with deduplication and pinning"
```

---

### Task 5: Dynamic Capture & Multi-Record Review Modal Component

**Files:**
- Create: `src/components/admin/patients/inbody/PatientInBodyCaptureModal.tsx`
- Create: `src/components/admin/patients/inbody/PatientInBodyCandidateGrid.tsx`
- Create: `src/components/admin/patients/inbody/PatientInBodyReviewSlider.tsx`
- Modify: `src/copy/diagnostics.ar.ts` & `src/copy/diagnostics.en.ts`
- Test: `src/components/admin/patients/inbody/__tests__/PatientInBodyCaptureModal.test.tsx`

**Interfaces:**
- Consumes: `inbody-capture.ts` server actions, diagnostics copy.
- Produces: `PatientInBodyCaptureModal` component with interactive candidate selection and review slider.

- [ ] **Step 1: Write failing component tests**
```typescript
// PatientInBodyCaptureModal.test.tsx
describe('PatientInBodyCaptureModal', () => {
  it('should display candidate grid on CSV upload and disable already-imported rows', async () => {
    // test upload, filter buttons, disabled row rendering
  });
  it('should allow navigating selected scans via tabs/slider and editing metrics', async () => {
    // test review slider navigation and removal of candidates
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `pnpm test src/components/admin/patients/inbody/__tests__/PatientInBodyCaptureModal.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Add localization keys to `src/copy/diagnostics.*.ts`**
Add copy for modal title, CSV dropzone, quick filter buttons (`Last 1`, `Last 5`, `All`), candidate table columns, duplicate badges (`Already Imported`, `Belongs to another patient`), and review slider labels.

- [ ] **Step 4: Implement modal, candidate grid, and review slider components**
Implement `PatientInBodyCandidateGrid` with filter pills and checkboxes (disabling duplicates). Implement `PatientInBodyReviewSlider` with tabs for each selected record, editable metric fields, delete button, and batch confirm button. Wire them into `PatientInBodyCaptureModal`.

- [ ] **Step 5: Run tests and verify they pass**
Run: `pnpm test src/components/admin/patients/inbody/__tests__/PatientInBodyCaptureModal.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**
```bash
git add src/components/admin/patients/inbody/ src/copy/diagnostics.*.ts
git commit -m "feat(diagnostics): implement PatientInBodyCaptureModal with candidate grid and review slider"
```

---

### Task 6: Profile Views Integration & InBody Pinning UI (Tab 6, Tab 1, Tab 3)

**Files:**
- Create: `src/components/admin/patients/PatientPinnedInBodyCard.tsx`
- Modify: `src/components/admin/patients/PatientFullDossierCards.tsx` (Tab 1 Dossier)
- Modify: `src/components/admin/patients/PatientInBodyTrendsCard.tsx` (Tab 6 Trends)
- Modify: `src/components/admin/patients/PatientInBodyHistoryTable.tsx` (Tab 6 History)
- Modify: `src/components/admin/patients/PatientInBodyQuickCapture.tsx` (Tab 6 Header Trigger)
- Modify: `src/components/admin/patients/PatientDocumentsGrid.tsx` (Tab 3 Header Trigger)
- Modify: `src/copy/patient-profile.ar.ts` & `src/copy/patient-profile.en.ts`
- Tests:
  - `src/components/admin/patients/__tests__/PatientPinnedInBodyCard.test.tsx`
  - `src/components/admin/patients/__tests__/PatientInBodyTrendsCard.test.tsx`
  - `src/components/admin/patients/__tests__/PatientInBodyHistoryTable.test.tsx`

**Interfaces:**
- Consumes: `PinnedInBodySnapshot`, `pinPatientInBodyAction`, `unpinPatientInBodyAction`, `PatientInBodyCaptureModal`.
- Produces: Integrated pinning and launch triggers across Tab 1, Tab 3, and Tab 6.

- [ ] **Step 1: Write failing tests for pinning UI and trends comparison**
```typescript
describe('InBody Pinning UI Integration', () => {
  it('should render PatientPinnedInBodyCard when snapshot exists', () => {
    // test Tab 1 pinned card
  });
  it('should toggle trend comparison between previous and pinned baseline', () => {
    // test PatientInBodyTrendsCard with pinned baseline
  });
  it('should render pinned badge and trigger unpin dialog in history table', () => {
    // test PatientInBodyHistoryTable pin actions
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `pnpm test src/components/admin/patients/__tests__/PatientPinnedInBodyCard.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `PatientPinnedInBodyCard` and integrate into `PatientFullDossierCards`**
Parse `profile.custom_pinned_inbody_json` on first paint and render `PatientPinnedInBodyCard` in Tab 1 alongside food recall and symptoms cards.

- [ ] **Step 4: Update `PatientInBodyTrendsCard` and `PatientInBodyHistoryTable`**
Update `PatientInBodyTrendsCard` to display baseline delta when a pinned scan exists. Add pinned badge and Pin/Unpin actions to `PatientInBodyHistoryTable`.

- [ ] **Step 5: Wire modal triggers to Tab 6 and Tab 3**
Add modal launcher button to Tab 6 (InBody ledger) and Tab 3 (Documents view).

- [ ] **Step 6: Run tests and verify they pass**
Run: `pnpm test src/components/admin/patients/__tests__/Patient*InBody*.test.tsx`
Expected: PASS.

- [ ] **Step 7: Commit**
```bash
git add src/components/admin/patients/ src/copy/patient-profile.*.ts
git commit -m "feat(diagnostics): integrate InBody pinning and modal launch triggers across tabs 1, 3, and 6"
```

---

### Task 7: Full Verification Gate

**Files:**
- All repository files.

- [ ] **Step 1: Run linter**
Run: `pnpm lint`
Expected: 0 errors, 0 warnings.

- [ ] **Step 2: Run TypeScript type checker**
Run: `pnpm type-check`
Expected: 0 errors.

- [ ] **Step 3: Run full test suite**
Run: `pnpm test`
Expected: All tests green.

- [ ] **Step 4: Run build check**
Run: `pnpm build`
Expected: Build succeeds with zero errors.
